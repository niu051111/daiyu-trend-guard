// Daiyu Trend Guard sandbox entrypoint (predicted-crypto-week-02, program/v1).
// The live EMA trend bot runs on our own infrastructure (node/bot.mjs);
// this offline entrypoint validates the predicted.gg binding receipt and
// publishes it to the output directory for the grader.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const repoDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const receiptPath = join(repoDir, 'PREDICTED.json');
let receipt: Record<string, unknown>;
try {
  receipt = JSON.parse(readFileSync(receiptPath, 'utf8')) as Record<string, unknown>;
} catch (err) {
  console.error(`binding receipt unreadable at ${receiptPath}: ${(err as Error).message}`);
  process.exit(1);
}

const requiredFields = ['handle', 'order', 'receipt'];
const missing = requiredFields.filter((field) => !(field in receipt));
if (missing.length > 0) {
  console.error(`binding receipt missing fields: ${missing.join(', ')}`);
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'PREDICTED.json'), `${JSON.stringify(receipt, null, 2)}\n`);
console.log(`published binding for ${String(receipt.handle)}`);
