// Arena promo5 generator + scorer. Family arena.promo5.disjunctive_routed_bundle
// 'A AND B AND C OR D AND E AND F': 2 promo3 inductions (1/branch) + 4 distinct
// distant cap families. Baseline promo4, candidate promo5. Seed Terry-held via
// env ARENA_PROMO5_SEED only; commitment argv[3] verified BEFORE generation.
// Output counts/set hashes only. One-shot, repeats 0.
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import { rng, score, TCAP } from './arena-cap17.mjs';
import { genPromo3 } from './arena-promo3.mjs';
import { FAMILIES } from './arena-promo4.mjs';
const require = createRequire(import.meta.url);
const custody = require('../app/arena-custody.js');
const promo4 = require('../app/arena-promo4.js');
const promo5 = require('../app/arena-promo5.js');

export const CAPABILITY_ID = 'arena.promo5.disjunctive_routed_bundle';
export const CONTEXTS = {
  scoring: CAPABILITY_ID + ':scoring-v1',
  'retention-24h': CAPABILITY_ID + ':retention-24h-v1',
  'retention-7d': CAPABILITY_ID + ':retention-7d-v1',
  'retention-30d': CAPABILITY_ID + ':retention-30d-v1',
};
function drawSubclaim(fam, seedStr, form, wantConsistent) {
  for (let round = 0; round < 16; round++) {
    for (const t of fam.gen(seedStr + ':pool' + round, 8, form)) {
      if (t.consistent === wantConsistent) {
        if (/ AND | OR /.test(t.text)) throw new Error('subclaim contains separator: ' + fam.id);
        return t;
      }
    }
  }
  throw new Error('generator could not draw subclaim: ' + fam.id);
}
export function genPromo5(seedStr, nTasks, form) {
  const rand = rng(seedStr), tasks = [];
  for (let t = 0; t < nTasks; t++) {
    const consistent = t % 2 === 0;
    // Branch fault plan: consistent = >=1 clean branch; inconsistent = both dirty.
    let faults;
    if (consistent) {
      const pattern = Math.floor(rand() * 3); // 0 both clean, 1 left clean, 2 right clean
      faults = [0, 0];
      if (pattern === 1) faults[1] = 1 + Math.floor(rand() * 3);
      if (pattern === 2) faults[0] = 1 + Math.floor(rand() * 3);
    } else {
      faults = [1 + Math.floor(rand() * 3), 1 + Math.floor(rand() * 3)];
    }
    const idx = FAMILIES.map((_, i) => i);
    for (let i = 0; i < 4; i++) {
      const j = i + Math.floor(rand() * (idx.length - i));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    const capFams = idx.slice(0, 4).map(i => FAMILIES[i]);
    const branches = [];
    for (let b = 0; b < 2; b++) {
      const inductionPos = Math.floor(rand() * 3);
      const fams = []; let ci = 0;
      for (let p = 0; p < 3; p++) fams.push(p === inductionPos
        ? { id: 'promo3_induction', gen: genPromo3 } : capFams[b * 2 + ci++]);
      const faulty = [false, false, false];
      const pos = [0, 1, 2];
      for (let i = 0; i < faults[b]; i++) {
        const j = i + Math.floor(rand() * (pos.length - i));
        [pos[i], pos[j]] = [pos[j], pos[i]]; faulty[pos[i]] = true;
      }
      branches.push(fams.map((fam, p) => ({
        fam, task: drawSubclaim(fam, seedStr + ':task' + t + ':b' + b + ':pos' + p + ':' + fam.id, form, !faulty[p]),
      })));
    }
    const branchCons = branches.map(br => br.every(s => s.task.consistent));
    const isCons = branchCons.some(Boolean);
    if (isCons !== consistent) throw new Error('generator consistency mismatch task ' + t);
    tasks.push({
      text: branches.map(br => br.map(s => s.task.text).join(' AND ')).join(' OR '),
      consistent,
      truth: branches.map((br, b) => 'branch' + b + '[' +
        br.map(s => s.fam.id + '=' + s.task.truth).join('; ') + ']').join(' OR '),
    });
  }
  return tasks;
}
export const SCORING_ARMS = [
  { arm: 'baseline', system: 'arena-promo4', check: () => promo4.check, n: 400, form: 'T0' },
  { arm: 'candidate', system: 'arena-promo5', check: () => promo5.check, n: 400, form: 'T0' },
  { arm: 'transfer', system: 'arena-promo5', check: () => promo5.check, n: 200, form: 'T1' },
  { arm: 'retention_immediate', system: 'arena-promo5', check: () => promo5.check, n: 200, form: 'T0' },
];
export function runScoring(seed) {
  const arms = {};
  for (const a of SCORING_ARMS) {
    const tasks = genPromo5(seed + ':' + a.arm, a.n, a.form);
    const res = score(a.check(), tasks);
    arms[a.arm] = { system: a.system, form: a.form, n: a.n,
      set_hash: custody.hashTaskSet(tasks), counts: res.counts, determination: res.determination };
  }
  return { capability_id: CAPABILITY_ID, session: 'scoring', tcap: TCAP, arms };
}
export function runRetention(seed, checkpoint) {
  const tasks = genPromo5(seed + ':' + checkpoint, 200, 'T0');
  const res = score(promo5.check, tasks);
  return { capability_id: CAPABILITY_ID, session: checkpoint, tcap: TCAP,
    arms: { [checkpoint]: { system: 'arena-promo5', form: 'T0', n: 200,
      set_hash: custody.hashTaskSet(tasks), counts: res.counts, determination: res.determination } } };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const session = process.argv[2], commitment = process.argv[3];
  const seed = process.env.ARENA_PROMO5_SEED, context = CONTEXTS[session];
  if (!context || !commitment || !seed) {
    console.error('usage: ARENA_PROMO5_SEED=... arena-promo5.mjs <scoring|retention-24h|retention-7d|retention-30d> <commitment-hex>');
    process.exit(1);
  }
  if (!custody.verifyReveal(commitment, seed, context)) {
    console.error('REJECTED: seed does not match commitment for context ' + context + ' — no tasks generated');
    process.exit(1);
  }
  const out = session === 'scoring' ? runScoring(seed) : runRetention(seed, session);
  out.context = context; out.seed_commitment = commitment; out.reveal_verified = true;
  console.log(JSON.stringify(out, null, 1));
}
