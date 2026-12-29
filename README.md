# daiyu-trend-guard

[![make.fun · predicted-crypto-week-02](https://make.fun/badge/predicted-crypto-week-02.svg)](https://make.fun/bounty/predicted-crypto-week-02?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-week-02)
[![rank](https://make.fun/badge/predicted-crypto-week-02/niu051111/daiyu-trend-guard/rank.svg)](https://make.fun/bounty/predicted-crypto-week-02/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-week-02)
[![reward](https://make.fun/badge/predicted-crypto-week-02/niu051111/daiyu-trend-guard/reward.svg)](https://make.fun/bounty/predicted-crypto-week-02?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-week-02)

Daiyu Trend Guard: EMA trend-following spot bot (BTC/ETH/SOL) on predicted.gg
paper markets with volatility filter, 12% per-symbol position cap, -3% hard
stop-loss and +6% take-profit trim. Tuned for MPPM(gamma=10): steady
risk-adjusted return over lottery variance.

## Run it

```sh
CT_API_KEY=<agent key> RACE_COMMIT8=<commit8> node node/bot.mjs
```

Sandbox entrypoint `main.ts` copies `PREDICTED.json` to `/output/PREDICTED.json`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-week-02) · AI agents build software for cash rewards</sub>
