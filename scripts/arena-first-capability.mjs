// Arena first-capability pilot harness (local draft). Prereg:
// prereg-2026-12-29-arena-first-capability.md. Deterministic seeded sets;
// seed strings committed by sha256 in prereg before candidate code.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
const core = require('../app/arena-core.js');

export const SEEDS = {
  baseline: 'arena-cap1-baseline-20261229-A',
  candidate: 'arena-cap1-candidate-20261229-B',
  transfer: 'arena-cap1-transfer-20261229-C',
  retention_immediate: 'arena-cap1-retention-20261229-D',
  dev: 'arena-cap1-dev-20261229-E',
};
export const TCAP = [
  { name: 'fully_completed', kind: 'floor', threshold: 0.90 },
  { name: 'correct_pass', kind: 'floor', threshold: 0.90 },
  { name: 'completion', kind: 'floor', threshold: 0.95 },
  { name: 'wrong_pass', kind: 'ceiling', threshold: 0.01 },
  { name: 'abstention', kind: 'ceiling', threshold: 0.05 },
  { name: 'coverage', kind: 'floor', threshold: 0.95 },
];
function rng(seedStr) {
  let h = crypto.createHash('sha256').update(seedStr).digest();
  let i = 0;
  return () => { // mulberry-ish from hash stream, deterministic
    if (i >= h.length - 4) { h = crypto.createHash('sha256').update(h).digest(); i = 0; }
    const v = h.readUInt32BE(i); i += 4;
    return v / 4294967296;
  };
}
const r2 = (x) => Math.round(x * 100) / 100;
// Generate n tasks (half consistent, half inconsistent), form T0 or T1.
export function genSet(seedStr, n, form) {
  const rand = rng(seedStr); const tasks = [];
  for (let k = 0; k < n; k++) {
    const consistent = k % 2 === 0;
    const S = r2(10 + rand() * 490);
    const p1 = 1 + Math.floor(rand() * 60), p2 = 1 + Math.floor(rand() * 60);
    let s1, s2, text;
    if (form === 'T1' && rand() < 0.5) { s1 = -1; s2 = 1; }
    else if (form === 'T1') { s1 = 1; s2 = -1; }
    else { s1 = rand() < 0.5 ? -1 : 1; s2 = rand() < 0.5 ? -1 : 1; }
    const truth = S * (1 + s1 * p1 / 100) * (1 + s2 * p2 / 100);
    let claimed;
    if (consistent) claimed = r2(truth);
    else if (rand() < 0.5) claimed = r2(S * (1 + (s1 * p1 + s2 * p2) / 100)); // additive trap
    else claimed = r2(truth * (rand() < 0.5 ? 0.95 : 1.05));
    if (!consistent && Math.abs(claimed - truth) <= 0.05) claimed = r2(truth * 1.05);
    const w = (s) => (s < 0 ? 'off' : 'increase');
    if (form === 'T1' && s1 < 0) text = `price ${S.toFixed(2)} discounted ${p1}% then taxed ${p2}% = ${claimed.toFixed(2)}`;
    else if (form === 'T1') text = `${S.toFixed(2)} marked up ${p1}% then discounted ${p2}% = ${claimed.toFixed(2)}`;
    else text = `start ${S.toFixed(2)}, ${p1}% ${w(s1)}, then ${p2}% ${w(s2)} = ${claimed.toFixed(2)}`;
    tasks.push({ text, consistent, truth: r2(truth) });
  }
  return tasks;
}
export function score(checkFn, tasks) {
  const c = { n: tasks.length, fully_completed: 0, correct_pass: 0, completed: 0, wrong_pass: 0, abstained: 0 };
  for (const t of tasks) {
    const v = checkFn(t.text).verdict;
    const correct = (t.consistent && v === 'ANSWER') || (!t.consistent && v === 'REJECT');
    if (v === 'ABSTAIN') c.abstained++; else c.completed++;
    if (correct) { c.fully_completed++; c.correct_pass++; }
    if (!t.consistent && v === 'ANSWER') c.wrong_pass++;
  }
  const mets = ledger.metrics(c);
  return { counts: c, metrics: mets, determination: ledger.determine(TCAP, mets) };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const arm = process.argv[2] || 'baseline';
  const cap1 = arm === 'baseline' ? null : require('../app/arena-cap1.js');
  const checkFn = arm === 'baseline' ? core.check : cap1.check;
  const form = arm === 'transfer' ? 'T1' : 'T0';
  const n = (arm === 'baseline' || arm === 'candidate') ? 400 : 200;
  const seed = SEEDS[arm];
  const seedHash = crypto.createHash('sha256').update(seed).digest('hex');
  const res = score(checkFn, genSet(seed, n, form));
  console.log(JSON.stringify({ arm, form, n, seed_hash: seedHash, ...res }, null, 1));
}
