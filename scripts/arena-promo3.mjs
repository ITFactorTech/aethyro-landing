// Arena promo3 promotion-tier generator + scorer (frozen by prereg hash).
// Family: arena.promo3.learned_dependent_induction — examples define two
// unknown affine rules f(x)=(a*x+b) mod p, g(y)=(c*y+d) mod p (p prime in
// {29,31,37,41,43}, a,c in 2..p-3, b,d in 0..p-1). Claim is about the
// dependent composition g(f(x_q)); x_q is in no f-example and f(x_q) is
// in no g-example, so neither stage is a lookup and both rules must be
// induced from examples. Inconsistent tasks carry a sampled trap claim:
// f(x_q) only, g(x_q) only, swapped f(g(x_q)), truth+1, or truth-1 (mod p).
// Baseline system: app/arena-promo2.js (heterogeneous bundle3 over cap41).
// Candidate: app/arena-promo3.js (induction + dependent composition;
// non-promo3 text delegates to promo2 unchanged).
// Seed: Terry-held, via env ARENA_PROMO3_SEED only — never argv, never
// printed, never stored. Commitment (sha256 hex) is argv[3]; the scorer
// verifies reveal against the arm context BEFORE generating any task and
// fails closed on mismatch. Output: counts/determinations/set hashes only.
// No task contents, no seed. One-shot: repeated_runs=0 per prereg; a crash
// is a receipted invalid evaluation, not a silent retry. The dummy
// rehearsal seed disclosed in the prereg receipt is BURNED and must never
// be used for scoring.
// Usage (PowerShell):
//   $env:ARENA_PROMO3_SEED = <hidden prompt>; node scripts/arena-promo3.mjs scoring <commitment-hex>
//   retention-24h / retention-7d / retention-30d likewise, fresh seed each.
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import { rng, score, TCAP } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
const custody = require('../app/arena-custody.js');
const promo2 = require('../app/arena-promo2.js');
const promo3 = require('../app/arena-promo3.js');

export const CAPABILITY_ID = 'arena.promo3.learned_dependent_induction';
export const CONTEXTS = {
  scoring: CAPABILITY_ID + ':scoring-v1',
  'retention-24h': CAPABILITY_ID + ':retention-24h-v1',
  'retention-7d': CAPABILITY_ID + ':retention-7d-v1',
  'retention-30d': CAPABILITY_ID + ':retention-30d-v1',
};
export const PRIMES = [29, 31, 37, 41, 43];
const mod = (n, p) => ((n % p) + p) % p;

function sampleDistinct(rand, p, k, exclude) {
  const out = [];
  while (out.length < k) {
    const v = Math.floor(rand() * p);
    if (!out.includes(v) && !(exclude && exclude.includes(v))) out.push(v);
  }
  return out;
}

export function genPromo3(seedStr, nTasks, form) {
  const rand = rng(seedStr), tasks = [];
  for (let t = 0; t < nTasks; t++) {
    const p = PRIMES[Math.floor(rand() * PRIMES.length)];
    const a = 2 + Math.floor(rand() * (p - 4)); // 2..p-3
    const c = 2 + Math.floor(rand() * (p - 4));
    const b = Math.floor(rand() * p);
    const d = Math.floor(rand() * p);
    const f = x => mod(a * x + b, p);
    const g = y => mod(c * y + d, p);
    const fXs = sampleDistinct(rand, p, 3, null);
    const gYs = sampleDistinct(rand, p, 3, null);
    // Query unseen in f-examples AND its intermediate unseen in g-examples.
    let xq = null;
    for (let tries = 0; tries < 1000 && xq === null; tries++) {
      const cand = Math.floor(rand() * p);
      if (!fXs.includes(cand) && !gYs.includes(f(cand))) xq = cand;
    }
    if (xq === null) throw new Error('generator could not draw unseen query task ' + t);
    const truth = g(f(xq));
    const consistent = t % 2 === 0;
    let claim = truth;
    if (!consistent) {
      const traps = [f(xq), g(xq), f(g(xq)), mod(truth + 1, p), mod(truth - 1, p)];
      claim = traps[Math.floor(rand() * traps.length)];
      if (claim === truth) claim = mod(truth + 1, p);
      if (claim === truth) throw new Error('generator emitted consistent trap task ' + t);
    }
    const fEx = fXs.map(x => [x, f(x)]);
    const gEx = gYs.map(y => [y, g(y)]);
    const text = form === 'T1'
      ? `Working modulo ${p}, rule F maps ${fEx.map(e => e[0] + ' to ' + e[1]).join(', ')}; ` +
        `rule G maps ${gEx.map(e => e[0] + ' to ' + e[1]).join(', ')}; ` +
        `claim: applying F then G to ${xq} gives ${claim}.`
      : `mod ${p}: ${fEx.map(e => `f(${e[0]})=${e[1]}`).join(', ')}; ` +
        `${gEx.map(e => `g(${e[0]})=${e[1]}`).join(', ')}; claim g(f(${xq}))=${claim}`;
    tasks.push({ text, consistent: claim === truth, truth });
  }
  return tasks;
}

// Scoring session arms derived from the single Terry-held scoring seed.
// Reveal after scoring lock burns exactly these sets; retention checkpoints
// use fresh independent seeds so reveal cannot expose future sets.
export const SCORING_ARMS = [
  { arm: 'baseline', system: 'arena-promo2', check: () => promo2.check, n: 400, form: 'T0' },
  { arm: 'candidate', system: 'arena-promo3', check: () => promo3.check, n: 400, form: 'T0' },
  { arm: 'transfer', system: 'arena-promo3', check: () => promo3.check, n: 200, form: 'T1' },
  { arm: 'retention_immediate', system: 'arena-promo3', check: () => promo3.check, n: 200, form: 'T0' },
];

export function runScoring(seed) {
  const arms = {};
  for (const a of SCORING_ARMS) {
    const tasks = genPromo3(seed + ':' + a.arm, a.n, a.form);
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
  const tasks = genPromo3(seed + ':' + checkpoint, 200, 'T0');
  const res = score(promo3.check, tasks);
  return {
    capability_id: CAPABILITY_ID, session: checkpoint, tcap: TCAP,
    arms: { [checkpoint]: {
      system: 'arena-promo3', form: 'T0', n: 200,
      set_hash: custody.hashTaskSet(tasks),
      counts: res.counts, determination: res.determination,
    } },
  };
}

// Windows-safe entry guard: pathToFileURL normalizes drive letters and
// backslashes; the promo1 `file://` + argv[1] form never matched on
// Windows and silently ran nothing (disclosed in promo1 record).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const session = process.argv[2];
  const commitment = process.argv[3];
  const seed = process.env.ARENA_PROMO3_SEED;
  const context = CONTEXTS[session];
  if (!context || !commitment || !seed) {
    console.error('usage: ARENA_PROMO3_SEED=... arena-promo3.mjs <scoring|retention-24h|retention-7d|retention-30d> <commitment-hex>');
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
