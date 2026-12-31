// Arena promo6 generator + scorer. Family arena.promo6.nested_grouped_bundle
// '(A OR B) AND (C OR D) AND E AND F': 2 promo3 inductions (1/group) + 4
// distinct distant cap families. Baseline promo5, candidate promo6. Seed
// Terry-held via env ARENA_PROMO6_SEED only; commitment argv[3] verified
// BEFORE generation. Output counts/set hashes only. One-shot, repeats 0.
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import { rng, score, TCAP } from './arena-cap17.mjs';
import { genPromo3 } from './arena-promo3.mjs';
import { FAMILIES } from './arena-promo4.mjs';
const require = createRequire(import.meta.url);
const custody = require('../app/arena-custody.js');
const promo5 = require('../app/arena-promo5.js');
const promo6 = require('../app/arena-promo6.js');

export const CAPABILITY_ID = 'arena.promo6.nested_grouped_bundle';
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
export function genPromo6(seedStr, nTasks, form) {
  const rand = rng(seedStr), tasks = [];
  for (let t = 0; t < nTasks; t++) {
    const consistent = t % 2 === 0;
    // Fault plan: groupFaults[g] = faulty subclaims in group g (0..2),
    // atomFaults = faulty atoms (0..2). Consistent iff no group fully
    // faulty and no atom faulty.
    let groupFaults, atomFaults;
    if (consistent) {
      groupFaults = [Math.floor(rand() * 2), Math.floor(rand() * 2)]; // 0 or 1
      atomFaults = 0;
    } else {
      const plan = Math.floor(rand() * 3); // 0 group, 1 atom, 2 both
      groupFaults = [Math.floor(rand() * 2), Math.floor(rand() * 2)];
      atomFaults = 0;
      if (plan !== 1) groupFaults[Math.floor(rand() * 2)] = 2;
      if (plan !== 0) atomFaults = 1 + Math.floor(rand() * 2);
    }
    const idx = FAMILIES.map((_, i) => i);
    for (let i = 0; i < 4; i++) {
      const j = i + Math.floor(rand() * (idx.length - i));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    const capFams = idx.slice(0, 4).map(i => FAMILIES[i]);
    const groups = [];
    for (let g = 0; g < 2; g++) {
      const inductionPos = Math.floor(rand() * 2);
      const fams = [0, 1].map(p => p === inductionPos
        ? { id: 'promo3_induction', gen: genPromo3 } : capFams[g]);
      const faulty = [false, false];
      if (groupFaults[g] === 2) { faulty[0] = faulty[1] = true; }
      else if (groupFaults[g] === 1) faulty[Math.floor(rand() * 2)] = true;
      groups.push(fams.map((fam, p) => ({
        fam, task: drawSubclaim(fam, seedStr + ':task' + t + ':g' + g + ':pos' + p + ':' + fam.id, form, !faulty[p]),
      })));
    }
    const atomFaulty = [false, false];
    if (atomFaults === 2) { atomFaulty[0] = atomFaulty[1] = true; }
    else if (atomFaults === 1) atomFaulty[Math.floor(rand() * 2)] = true;
    const atoms = [0, 1].map(a => ({
      fam: capFams[2 + a],
      task: drawSubclaim(capFams[2 + a], seedStr + ':task' + t + ':atom' + a + ':' + capFams[2 + a].id, form, !atomFaulty[a]),
    }));
    const isCons = groups.every(gr => gr.some(s => s.task.consistent)) &&
      atoms.every(s => s.task.consistent);
    if (isCons !== consistent) throw new Error('generator consistency mismatch task ' + t);
    tasks.push({
      text: groups.map(gr => '(' + gr.map(s => s.task.text).join(' OR ') + ')')
        .concat(atoms.map(s => s.task.text)).join(' AND '),
      consistent,
      truth: groups.map((gr, g) => 'group' + g + '[' +
        gr.map(s => s.fam.id + '=' + s.task.truth).join('; ') + ']')
        .concat(atoms.map(s => s.fam.id + '=' + s.task.truth)).join(' AND '),
    });
  }
  return tasks;
}
export const SCORING_ARMS = [
  { arm: 'baseline', system: 'arena-promo5', check: () => promo5.check, n: 400, form: 'T0' },
  { arm: 'candidate', system: 'arena-promo6', check: () => promo6.check, n: 400, form: 'T0' },
  { arm: 'transfer', system: 'arena-promo6', check: () => promo6.check, n: 200, form: 'T1' },
  { arm: 'retention_immediate', system: 'arena-promo6', check: () => promo6.check, n: 200, form: 'T0' },
];
export function runScoring(seed) {
  const arms = {};
  for (const a of SCORING_ARMS) {
    const tasks = genPromo6(seed + ':' + a.arm, a.n, a.form);
    const res = score(a.check(), tasks);
    arms[a.arm] = { system: a.system, form: a.form, n: a.n,
      set_hash: custody.hashTaskSet(tasks), counts: res.counts, determination: res.determination };
  }
  return { capability_id: CAPABILITY_ID, session: 'scoring', tcap: TCAP, arms };
}
export function runRetention(seed, checkpoint) {
  const tasks = genPromo6(seed + ':' + checkpoint, 200, 'T0');
  const res = score(promo6.check, tasks);
  return { capability_id: CAPABILITY_ID, session: checkpoint, tcap: TCAP,
    arms: { [checkpoint]: { system: 'arena-promo6', form: 'T0', n: 200,
      set_hash: custody.hashTaskSet(tasks), counts: res.counts, determination: res.determination } } };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const session = process.argv[2], commitment = process.argv[3];
  const seed = process.env.ARENA_PROMO6_SEED, context = CONTEXTS[session];
  if (!context || !commitment || !seed) {
    console.error('usage: ARENA_PROMO6_SEED=... arena-promo6.mjs <scoring|retention-24h|retention-7d|retention-30d> <commitment-hex>');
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
