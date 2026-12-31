// Arena promo1 promotion-tier scorer (frozen by prereg hash).
// Family: arena.promo1.two_step_percent (sequential percent, cap1 shape).
// Baseline system: app/arena-core.js. Candidate: app/arena-cap1.js.
// Seed: Terry-held, via env ARENA_PROMO1_SEED only — never argv, never
// printed, never stored. Commitment (sha256 hex) is argv[3]; the scorer
// verifies reveal against the arm context BEFORE generating any task and
// fails closed on mismatch. Output: counts/determinations/set hashes only.
// No task contents, no seed. One-shot: repeated_runs=0 per prereg; a crash
// is a receipted invalid evaluation, not a silent retry.
// Usage:
//   ARENA_PROMO1_SEED=... node scripts/arena-promo1.mjs scoring <commitment-hex>
//   ARENA_PROMO1_SEED=... node scripts/arena-promo1.mjs retention-24h <commitment-hex>
//   (retention-7d / retention-30d likewise, each with its own fresh seed)
import { createRequire } from 'module';
import { genSet, score, TCAP } from './arena-first-capability.mjs';
const require = createRequire(import.meta.url);
const custody = require('../app/arena-custody.js');
const core = require('../app/arena-core.js');
const cap1 = require('../app/arena-cap1.js');

export const CAPABILITY_ID = 'arena.promo1.two_step_percent';
export const CONTEXTS = {
  scoring: CAPABILITY_ID + ':scoring-v1',
  'retention-24h': CAPABILITY_ID + ':retention-24h-v1',
  'retention-7d': CAPABILITY_ID + ':retention-7d-v1',
  'retention-30d': CAPABILITY_ID + ':retention-30d-v1',
};
// Scoring session arms derived from the single Terry-held scoring seed.
// Reveal after scoring lock burns exactly these sets; retention checkpoints
// use fresh independent seeds so reveal cannot expose future sets.
export const SCORING_ARMS = [
  { arm: 'baseline', system: 'arena-core', check: () => core.check, n: 400, form: 'T0' },
  { arm: 'candidate', system: 'arena-cap1', check: () => cap1.check, n: 400, form: 'T0' },
  { arm: 'transfer', system: 'arena-cap1', check: () => cap1.check, n: 200, form: 'T1' },
  { arm: 'retention_immediate', system: 'arena-cap1', check: () => cap1.check, n: 200, form: 'T0' },
];

export function runScoring(seed) {
  const arms = {};
  for (const a of SCORING_ARMS) {
    const tasks = genSet(seed + ':' + a.arm, a.n, a.form);
    const res = score(a.check(), tasks);
    arms[a.arm] = {
      system: a.system, form: a.form, n: a.n,
      set_hash: custody.hashTaskSet(tasks),
      counts: res.counts, determination: res.determination,
    };
  }
  return { capability_id: CAPABILITY_ID, session: 'scoring', tcap: TCAP, arms };
}

export function runRetention(seed, checkpoint) {
  const tasks = genSet(seed + ':' + checkpoint, 200, 'T0');
  const res = score(cap1.check, tasks);
  return {
    capability_id: CAPABILITY_ID, session: checkpoint, tcap: TCAP,
    arms: { [checkpoint]: {
      system: 'arena-cap1', form: 'T0', n: 200,
      set_hash: custody.hashTaskSet(tasks),
      counts: res.counts, determination: res.determination,
    } },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const session = process.argv[2];
  const commitment = process.argv[3];
  const seed = process.env.ARENA_PROMO1_SEED;
  const context = CONTEXTS[session];
  if (!context || !commitment || !seed) {
    console.error('usage: ARENA_PROMO1_SEED=... arena-promo1.mjs <scoring|retention-24h|retention-7d|retention-30d> <commitment-hex>');
    process.exit(1);
  }
  if (!custody.verifyReveal(commitment, seed, context)) {
    console.error('REJECTED: seed does not match commitment for context ' + context + ' — no tasks generated');
    process.exit(1);
  }
  const out = session === 'scoring' ? runScoring(seed) : runRetention(seed, session);
  out.context = context;
  out.seed_commitment = commitment;
  out.reveal_verified = true;
  console.log(JSON.stringify(out, null, 1));
}
