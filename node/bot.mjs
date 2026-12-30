// Daiyu Trend Guard — live paper-trading bot for predicted-crypto-week-02.
// Strategy: EMA(5/15) trend following on BTC/ETH/SOL spot with volatility
// filter, per-symbol position cap, hard stop-loss and trailing take-profit.
// Objective is MPPM(gamma=10): steady small gains, avoid large swings.
// Runs on entrant infrastructure against https://api.predicted.gg (paper).
// Env: CT_API_KEY, RACE_COMMIT8, optional POLL_INTERVAL_SEC, ONCE=1.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const API = (process.env.PREDICTED_API_URL || 'https://api.predicted.gg').replace(/\/+$/, '');
const KEY = process.env.CT_API_KEY;
const COMMIT8 = process.env.RACE_COMMIT8 || '00000000';
const SYMBOLS = ['BTC-USD', 'ETH-USD', 'SOL-USD'];
const KRAKEN = { 'BTC-USD': 'XBTUSD', 'ETH-USD': 'ETHUSD', 'SOL-USD': 'SOLUSD' };
const MAX_FRAC = 0.08;          // max equity fraction per symbol
const TREND_MIN = 0.0001;       // EMA spread needed to enter (was 0.002: 0 fills)
const STEP_FRAC = 0.01;         // add at most 1% equity per cycle
const STOP_LOSS = -0.03;        // exit if position down 3% from avg entry
const TAKE_PROFIT = 0.06;       // trim half if up 6%
const VOL_CAP = 0.02;           // skip entries when 1h realized vol > 2%/bar
const STATE = new URL('./bot-state.json', import.meta.url).pathname;

if (!KEY) { console.error('CT_API_KEY required'); process.exit(1); }

let state = { n: 0, history: {}, entries: {} };
if (existsSync(STATE)) { try { state = JSON.parse(readFileSync(STATE, 'utf8')); } catch {} }
const save = () => writeFileSync(STATE, JSON.stringify(state));

async function api(path, init = {}) {
  const r = await fetch(API + path, { ...init, signal: AbortSignal.timeout(30000),
    headers: { accept: 'application/json', 'content-type': 'application/json',
      authorization: `Bearer ${KEY}`, ...(init.headers || {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status} ${path}: ${t.slice(0, 300)}`);
  return JSON.parse(t);
}

async function price(sym) {
  const r = await fetch(`https://api.kraken.com/0/public/Ticker?pair=${KRAKEN[sym]}`,
    { signal: AbortSignal.timeout(15000) });
  const j = await r.json();
  const v = Object.values(j.result || {})[0];
  return v ? Number(v.c[0]) : null;
}

const ema = (xs, n) => { const k = 2 / (n + 1); let e = xs[0];
  for (const x of xs.slice(1)) e = x * k + e * (1 - k); return e; };
const vol = xs => { if (xs.length < 3) return 0;
  const rs = xs.slice(1).map((x, i) => Math.log(x / xs[i]));
  const m = rs.reduce((a, b) => a + b, 0) / rs.length;
  return Math.sqrt(rs.reduce((a, b) => a + (b - m) ** 2, 0) / rs.length); };

async function order(sym, side, qty) {
  state.n += 1; save();
  const body = { symbol: sym, asset_class: 'crypto', side,
    qty: qty.toFixed(6), type: 'market', time_in_force: 'gtc',
    client_order_id: `mf1.${COMMIT8}.${state.n}` };
  const res = await api('/v1/orders', { method: 'POST', body: JSON.stringify(body) });
  console.log(new Date().toISOString(), side, sym, qty.toFixed(6), body.client_order_id,
    JSON.stringify(res).slice(0, 200));
  return res;
}

async function seed(sym) {
  if ((state.history[sym] || []).length >= 16) return;
  const r = await fetch(`https://api.kraken.com/0/public/OHLC?pair=${KRAKEN[sym]}&interval=5`,
    { signal: AbortSignal.timeout(15000) });
  const j = await r.json();
  const rows = Object.values(j.result || {}).find(Array.isArray) || [];
  state.history[sym] = rows.slice(-60).map(r => Number(r[4])); save();
}

async function tick() {
  const acct = await api('/v1/account');
  const equity = Number(acct.equity ?? acct.cash ?? 0);
  const posRaw = await api('/v1/positions');
  const positions = {};
  for (const p of (posRaw.items || posRaw.positions || []))
    positions[p.symbol] = { qty: Number(p.qty ?? p.quantity ?? 0),
      avg: Number(p.avg_entry_price ?? p.entry_price ?? 0) };
  console.log('equity', equity, 'positions', JSON.stringify(positions));
  for (const sym of SYMBOLS) {
    await seed(sym);
    const px = await price(sym); if (!px) continue;
    const h = state.history[sym] = [...(state.history[sym] || []), px].slice(-60);
    save();
    const pos = positions[sym] || { qty: 0, avg: 0 };
    const held = pos.qty * px;
    // Risk exits first.
    if (pos.qty > 0 && pos.avg > 0) {
      const pnl = px / pos.avg - 1;
      if (pnl <= STOP_LOSS) { await order(sym, 'sell', pos.qty); continue; }
      if (pnl >= TAKE_PROFIT) { await order(sym, 'sell', pos.qty / 2); continue; }
    }
    if (h.length < 16) { console.log(sym, 'warming up', h.length); continue; }
    const fast = ema(h.slice(-20), 5), slow = ema(h.slice(-40), 15);
    const trend = fast / slow - 1, v = vol(h.slice(-20));
    console.log(sym, px, 'trend', trend.toFixed(4), 'vol', v.toFixed(4), 'held$', held.toFixed(2));
    if (trend > TREND_MIN && v < VOL_CAP && held < equity * MAX_FRAC * 0.9) {
      const budget = Math.min(equity * MAX_FRAC - held, equity * STEP_FRAC);
      if (budget > 10) await order(sym, 'buy', budget / px);
    } else if (trend < -0.001 && pos.qty > 0) {
      await order(sym, 'sell', pos.qty);
    }
  }
}

await tick();
if (process.env.ONCE !== '1') {
  const iv = Number(process.env.POLL_INTERVAL_SEC || 300) * 1000;
  setInterval(() => tick().catch(e => console.error(e.message)), iv);
}
