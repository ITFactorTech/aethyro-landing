// Arena promo4 tests — unit + negative controls only. Uses the BURNED
// dummy rehearsal seed for structural generator checks; no scoring, no
// capability claim. Run: node scripts/arena-promo4-test.mjs
import { createRequire } from 'module';
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { genPromo4, FAMILIES, INDUCTION_FAMILY, CONTEXTS, CAPABILITY_ID } from './arena-promo4.mjs';
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const promo4 = require('../app/arena-promo4.js');
const promo3 = require('../app/arena-promo3.js');
const custody = require('../app/arena-custody.js');
const DUMMY = 'promo4-dummy-rehearsal-BURNED-20261230';

let pass = 0, fail = 0;
function eq(name, actual, expected) {
  if (actual === expected) { pass++; }
  else { fail++; console.error('FAIL', name, 'actual=', actual, 'expected=', expected); }
}
function ok(name, cond) { eq(name, !!cond, true); }

// Registry: 47 routed modules; the 46 cap/compose entries match the
// frozen router-shadow registry kind ownership exactly; promo3 added.
eq('registry size', promo4.registry.length, 47);
eq('candidate family', promo4.family, CAPABILITY_ID);
eq('live_write false', promo4.live_write, false);
const shadow = JSON.parse(fs.readFileSync(path.join(HERE, 'arena-router-registry.json'), 'utf8'));
eq('shadow registry entries', shadow.entries.length, 47); // 46 families + core
const byId = Object.fromEntries(promo4.registry.map(e => [e.family_id, e]));
let kindMismatch = 0;
for (const e of shadow.entries) {
  if (e.family_id === 'core') continue;
  const mine = byId[e.family_id];
  if (!mine || mine.module !== e.module ||
      mine.kind_exact !== e.kind_exact || mine.kind_prefix !== e.kind_prefix) kindMismatch++;
}
eq('kind ownership matches router registry', kindMismatch, 0);
eq('promo3 kind', byId.promo3.kind_exact, 'promo3_learned_dependent_induction');
ok('core not routed', !byId.core);

// Routing: single decider (induction), zero decider, multi-match.
const induction = 'mod 29: f(1)=5, f(2)=8, f(3)=11; g(0)=1, g(1)=3, g(2)=5; claim g(f(4))=0';
const rInd = promo4.routeSubclaim(induction);
eq('induction routes to promo3', rInd.family, 'promo3');
eq('induction verdict', rInd.verdict, 'ANSWER');
const inductionTrap = 'mod 29: f(1)=5, f(2)=8, f(3)=11; g(0)=1, g(1)=3, g(2)=5; claim g(f(4))=14';
eq('f-only trap REJECTs via promo3', promo4.routeSubclaim(inductionTrap).verdict, 'REJECT');
const rZero = promo4.routeSubclaim('zzz not a claim zzz');
eq('zero decider ABSTAIN', rZero.verdict, 'ABSTAIN');
eq('zero decider branch', rZero.branch, 'zero_decider');
// Real multi-match text (cap13 matrices + cap26 linalg both own-decide):
const rMulti = promo4.routeSubclaim('the determinant of [[7, -3], [8, -5]] equals -11');
eq('multi-match ABSTAIN', rMulti.verdict, 'ABSTAIN');
eq('multi-match branch', rMulti.branch, 'multi_match_abstain');
eq('multi-match conflict flag', rMulti.conflict, true);
eq('multi-match deciders', rMulti.deciders.join(','), 'cap13,cap26');

// Bundle aggregation over generated subclaims (burned dummy seed).
function draw(fam, seed, wantConsistent) {
  const pool = fam.gen(seed, 8, 'T0');
  const t = pool.find(x => x.consistent === wantConsistent);
  if (!t) throw new Error('no draw ' + fam.id);
  return t.text;
}
const good = [
  draw(INDUCTION_FAMILY, DUMMY + ':test:ind', true),
  draw(FAMILIES[0], DUMMY + ':test:a', true),
  draw(FAMILIES[1], DUMMY + ':test:b', true),
  draw(FAMILIES[2], DUMMY + ':test:c', true),
];
eq('all-consistent bundle ANSWER', promo4.check(good.join(' AND ')).verdict, 'ANSWER');
const oneFault = good.slice();
oneFault[2] = draw(FAMILIES[1], DUMMY + ':test:b', false);
eq('3 ANSWER + 1 REJECT is REJECT (no majority)', promo4.check(oneFault.join(' AND ')).verdict, 'REJECT');
const oneAbstain = good.slice();
oneAbstain[1] = 'zzz not a claim zzz';
eq('3 ANSWER + 1 ABSTAIN is ABSTAIN', promo4.check(oneAbstain.join(' AND ')).verdict, 'ABSTAIN');
const oneMulti = good.slice();
oneMulti[3] = 'the determinant of [[7, -3], [8, -5]] equals -11';
const multiBundle = promo4.check(oneMulti.join(' AND '));
eq('multi-match subclaim blocks bundle', multiBundle.verdict, 'ABSTAIN');
eq('multi-match conflict in receipt', multiBundle.receipt.conflicts[3], true);
eq('wrong part count (3) ABSTAIN', promo4.check(good.slice(0, 3).join(' AND ')).verdict, 'ABSTAIN');
eq('wrong part count (5) ABSTAIN', promo4.check(good.concat(good[0]).join(' AND ')).verdict, 'ABSTAIN');
eq('empty part ABSTAIN', promo4.check(good.slice(0, 3).join(' AND ') + ' AND ').verdict, 'ABSTAIN');

// Non-bundle delegation is promo3 unchanged (superset).
eq('single induction delegates', promo4.check(induction).verdict, promo3.check(induction).verdict);
eq('nonsense delegates ABSTAIN', promo4.check('zzz not a claim zzz').verdict, 'ABSTAIN');

// Generator structure (burned dummy seed, small n): 4 parts, exactly
// one induction subclaim, alternating consistency, baseline abstains.
for (const form of ['T0', 'T1']) {
  const tasks = genPromo4(DUMMY + ':test-gen:' + form, 20, form);
  eq(form + ' task count', tasks.length, 20);
  let badParts = 0, badCons = 0, baselineDecided = 0, candidateWrong = 0;
  tasks.forEach((t, i) => {
    if (t.text.split(' AND ').length !== 4) badParts++;
    if (t.consistent !== (i % 2 === 0)) badCons++;
    if (promo3.check(t.text).verdict !== 'ABSTAIN') baselineDecided++;
    const v = promo4.check(t.text).verdict;
    const truth = t.consistent ? 'ANSWER' : 'REJECT';
    if (v !== 'ABSTAIN' && v !== truth) candidateWrong++;
  });
  eq(form + ' all 4-part', badParts, 0);
  eq(form + ' alternating consistency', badCons, 0);
  eq(form + ' baseline promo3 abstains on all', baselineDecided, 0);
  eq(form + ' candidate never wrong (abstain allowed)', candidateWrong, 0);
}

// Custody: commitment binds context; wrong context/seed rejected.
const commitment = custody.commitSeed(DUMMY, CONTEXTS.scoring);
ok('commitment is hex64', /^[0-9a-f]{64}$/.test(commitment));
eq('reveal verifies', custody.verifyReveal(commitment, DUMMY, CONTEXTS.scoring), true);
eq('wrong context rejected', custody.verifyReveal(commitment, DUMMY, CONTEXTS['retention-24h']), false);
eq('wrong seed rejected', custody.verifyReveal(commitment, DUMMY + 'x', CONTEXTS.scoring), false);

// Scorer CLI negative control: wrong commitment -> REJECTED, exit 1,
// no tasks generated. (Windows-safe pathToFileURL guard is in the
// frozen scorer source; this spawn proves the entry guard fires.)
const bad = spawnSync(process.execPath,
  [path.join(HERE, 'arena-promo4.mjs'), 'scoring', '0'.repeat(64)],
  { env: { ...process.env, ARENA_PROMO4_SEED: DUMMY }, encoding: 'utf8' });
eq('wrong commitment exit 1', bad.status, 1);
ok('wrong commitment REJECTED', /REJECTED/.test(bad.stderr));
eq('wrong commitment no stdout tasks', bad.stdout.trim(), '');
const noSeed = spawnSync(process.execPath,
  [path.join(HERE, 'arena-promo4.mjs'), 'scoring', commitment],
  { env: { ...process.env, ARENA_PROMO4_SEED: '' }, encoding: 'utf8' });
eq('missing seed exit 1', noSeed.status, 1);

console.log(JSON.stringify({ test: fail === 0 ? 'PASS' : 'FAIL', pass, fail,
  dummy_seed_burned: DUMMY, scoring_run: false }, null, 1));
process.exit(fail === 0 ? 0 : 1);
