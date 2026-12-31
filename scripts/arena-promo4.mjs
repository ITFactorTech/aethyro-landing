// Arena promo4 promotion-tier generator + scorer (frozen by prereg hash).
// Family: arena.promo4.routed_composed_bundle — exactly 4 subclaims
// joined by ' AND ': exactly 1 promo3 learned-dependent-induction
// subclaim (frozen genPromo3) + 3 subclaims from distinct families of
// the 8 distant post-cap17 families used by promo2 (cap18 logic, cap21
// modular, cap22 polynomials, cap33 finite fields, cap36 information
// theory, cap38 bayesian, cap39 markov chains, cap41 optimization),
// subset/order/induction position sampled per task; inconsistent tasks
// carry 1 faulty subclaim (50%), 2 (30%), or 3 (20%) at sampled
// positions, never 4. Baseline system: app/arena-promo3.js (strict
// induction parse or promo2 delegation; neither decides a 4-bundle
// containing an induction conjunct). Candidate: app/arena-promo4.js
// (registry/router over cap1..41 + compose1..5 + promo3, multi-match
// ABSTAIN, fail-closed aggregation; non-bundle text delegates to
// promo3 unchanged).
// Seed: Terry-held, via env ARENA_PROMO4_SEED only — never argv, never
// printed, never stored. Commitment (sha256 hex) is argv[3]; the scorer
// verifies reveal against the arm context BEFORE generating any task and
// fails closed on mismatch. Output: counts/determinations/set hashes only.
// No task contents, no seed. One-shot: repeated_runs=0 per prereg; a crash
// is a receipted invalid evaluation, not a silent retry. The dummy
// rehearsal seed disclosed in the prereg receipt is BURNED and must never
// be used for scoring.
// Usage (PowerShell):
//   $env:ARENA_PROMO4_SEED = <hidden prompt>; node scripts/arena-promo4.mjs scoring <commitment-hex>
//   retention-24h / retention-7d / retention-30d likewise, fresh seed each.
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import { rng, score, TCAP } from './arena-cap17.mjs';
import { genPromo3 } from './arena-promo3.mjs';
import { genCap18 } from './arena-cap18.mjs';
import { genCap21 } from './arena-cap21.mjs';
import { genCap22 } from './arena-cap22.mjs';
import { genCap39 } from './arena-cap39.mjs';
import { genCap33 } from './arena-cap33.mjs';
import { genCap36 } from './arena-cap36.mjs';
import { genCap38 } from './arena-cap38.mjs';
import { genCap41 } from './arena-cap41.mjs';
const require = createRequire(import.meta.url);
const custody = require('../app/arena-custody.js');
const promo3 = require('../app/arena-promo3.js');
const promo4 = require('../app/arena-promo4.js');

export const CAPABILITY_ID = 'arena.promo4.routed_composed_bundle';
export const CONTEXTS = {
  scoring: CAPABILITY_ID + ':scoring-v1',
  'retention-24h': CAPABILITY_ID + ':retention-24h-v1',
  'retention-7d': CAPABILITY_ID + ':retention-7d-v1',
  'retention-30d': CAPABILITY_ID + ':retention-30d-v1',
};
export const FAMILIES = [
  { id: 'cap18_logic', gen: genCap18 },
  { id: 'cap21_modular', gen: genCap21 },
  { id: 'cap22_polynomials', gen: genCap22 },
  { id: 'cap39_markov_chains', gen: genCap39 },
  { id: 'cap33_finite_fields', gen: genCap33 },
  { id: 'cap36_information_theory', gen: genCap36 },
  { id: 'cap38_bayesian', gen: genCap38 },
  { id: 'cap41_optimization', gen: genCap41 },
];
export const INDUCTION_FAMILY = { id: 'promo3_induction', gen: genPromo3 };

// Draw one subclaim of the wanted consistency from a frozen family
// generator. Pool-pick is deterministic: first pool task whose
// consistent flag matches; pool rounds extend the derived seed.
function drawSubclaim(fam, seedStr, form, wantConsistent) {
  for (let round = 0; round < 16; round++) {
    const pool = fam.gen(seedStr + ':pool' + round, 8, form);
    for (const t of pool) {
      if (t.consistent === wantConsistent) {
        if (t.text.indexOf(' AND ') !== -1) throw new Error('subclaim contains bundle separator: ' + fam.id);
        return t;
      }
    }
  }
  throw new Error('generator could not draw subclaim: ' + fam.id);
}

export function genPromo4(seedStr, nTasks, form) {
  const rand = rng(seedStr), tasks = [];
  for (let t = 0; t < nTasks; t++) {
    const consistent = t % 2 === 0;
    // Sample 3 distinct cap families in sampled order (partial Fisher-Yates),
    // then sample the induction subclaim's position among the 4 slots.
    const idx = FAMILIES.map((_, i) => i);
    for (let i = 0; i < 3; i++) {
      const j = i + Math.floor(rand() * (idx.length - i));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    const capFams = idx.slice(0, 3).map(i => FAMILIES[i]);
    const inductionPos = Math.floor(rand() * 4);
    const fams = [];
    let ci = 0;
    for (let p = 0; p < 4; p++) {
      fams.push(p === inductionPos ? INDUCTION_FAMILY : capFams[ci++]);
    }
    // Fault plan: consistent tasks have none; inconsistent tasks carry
    // 1 fault (50%), 2 faults (30%), or 3 faults (20%) at sampled spots.
    const faulty = [false, false, false, false];
    if (!consistent) {
      const r = rand();
      const faultCount = r < 0.5 ? 1 : (r < 0.8 ? 2 : 3);
      const pos = [0, 1, 2, 3];
      for (let i = 0; i < faultCount; i++) {
        const j = i + Math.floor(rand() * (pos.length - i));
        [pos[i], pos[j]] = [pos[j], pos[i]];
        faulty[pos[i]] = true;
      }
    }
    const subs = fams.map((fam, p) =>
      drawSubclaim(fam, seedStr + ':task' + t + ':pos' + p + ':' + fam.id, form, !faulty[p]));
    const isCons = subs.every(s => s.consistent);
    if (isCons !== consistent) throw new Error('generator consistency mismatch task ' + t);
    tasks.push({
      text: subs.map(s => s.text).join(' AND '),
      consistent,
      truth: fams.map((fam, p) => fam.id + '=' + subs[p].truth).join('; '),
    });
  }
  return tasks;
}

// Scoring session arms derived from the single Terry-held scoring seed.
// Reveal after scoring lock burns exactly these sets; retention checkpoints
// use fresh independent seeds so reveal cannot expose future sets.
export const SCORING_ARMS = [
  { arm: 'baseline', system: 'arena-promo3', check: () => promo3.check, n: 400, form: 'T0' },
  { arm: 'candidate', system: 'arena-promo4', check: () => promo4.check, n: 400, form: 'T0' },
  { arm: 'transfer', system: 'arena-promo4', check: () => promo4.check, n: 200, form: 'T1' },
  { arm: 'retention_immediate', system: 'arena-promo4', check: () => promo4.check, n: 200, form: 'T0' },
];

export function runScoring(seed) {
  const arms = {};
  for (const a of SCORING_ARMS) {
    const tasks = genPromo4(seed + ':' + a.arm, a.n, a.form);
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
  const tasks = genPromo4(seed + ':' + checkpoint, 200, 'T0');
  const res = score(promo4.check, tasks);
  return {
    capability_id: CAPABILITY_ID, session: checkpoint, tcap: TCAP,
    arms: { [checkpoint]: {
      system: 'arena-promo4', form: 'T0', n: 200,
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
  const seed = process.env.ARENA_PROMO4_SEED;
  const context = CONTEXTS[session];
  if (!context || !commitment || !seed) {
    console.error('usage: ARENA_PROMO4_SEED=... arena-promo4.mjs <scoring|retention-24h|retention-7d|retention-30d> <commitment-hex>');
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
