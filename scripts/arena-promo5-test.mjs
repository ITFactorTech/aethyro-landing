import { createRequire } from 'module';
import { genPromo5, runScoring } from './arena-promo5.mjs';
const require = createRequire(import.meta.url);
const promo5 = require('../app/arena-promo5.js');
const promo4 = require('../app/arena-promo4.js');
const engine = require('../app/arena-capability-engine.js');
const ledger = require('../app/arena-organic-ledger.json');
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('FAIL', name)); };

// Branch logic (Kleene)
const S = v => ({ verdict: v });
ok('branch all answer', promo5.branchVerdict([S('ANSWER'),S('ANSWER'),S('ANSWER')]) === 'ANSWER');
ok('branch any reject', promo5.branchVerdict([S('ANSWER'),S('REJECT'),S('ABSTAIN')]) === 'REJECT');
ok('branch abstain', promo5.branchVerdict([S('ANSWER'),S('ABSTAIN'),S('ANSWER')]) === 'ABSTAIN');
// Malformed bundles abstain, no delegation
ok('one branch abstain', promo5.check('1 + 1 = 2 OR 2 + 2 = 4').verdict === 'ABSTAIN');
ok('three branches abstain', promo5.check('a AND b AND c OR d AND e AND f OR g AND h AND i').verdict === 'ABSTAIN');
ok('empty subclaim abstain', promo5.check('a AND  AND c OR d AND e AND f').verdict === 'ABSTAIN');
// Non-bundle delegates to promo4 (superset)
ok('delegate parity', promo5.check('12 * 7 = 84').verdict === promo4.check('12 * 7 = 84').verdict);
// Generator shape + baseline lacks + candidate decides (burned dummy seed)
const tasks = genPromo5('promo5-test-BURNED', 40, 'T0');
ok('gen 40', tasks.length === 40);
ok('gen form', tasks.every(t => t.text.split(' OR ').length === 2 &&
  t.text.split(' OR ').every(b => b.split(' AND ').length === 3)));
ok('gen balance', tasks.filter(t => t.consistent).length === 20);
ok('baseline abstains all', tasks.every(t => promo4.check(t.text).verdict === 'ABSTAIN'));
ok('candidate correct all', tasks.every(t =>
  promo5.check(t.text).verdict === (t.consistent ? 'ANSWER' : 'REJECT')));
const t1 = genPromo5('promo5-test-BURNED-t1', 40, 'T1');
ok('transfer correct all', t1.every(t =>
  promo5.check(t.text).verdict === (t.consistent ? 'ANSWER' : 'REJECT')));
// Full dummy scoring arms
const out = runScoring('promo5-dummy-rehearsal-BURNED-20261231');
ok('baseline 0/400', out.arms.baseline.counts.correct_pass === 0 && out.arms.baseline.counts.abstained === 400);
ok('candidate 400/400', out.arms.candidate.counts.correct_pass === 400 && out.arms.candidate.counts.wrong_pass === 0);
ok('transfer 200/200', out.arms.transfer.counts.correct_pass === 200 && out.arms.transfer.counts.wrong_pass === 0);
ok('retention 200/200', out.arms.retention_immediate.counts.correct_pass === 200);
// Organic engine: real ledger stays 0, detector fail-closed, clusters tiers
const det = engine.detectDeficits(ledger);
ok('organic_new 0', det.ok && det.organic_new === 0 && det.clusters.length === 0);
ok('detector fail-closed', engine.detectDeficits(null).ok === false);
const fake = { kind: 'arena_organic_ledger', organic_new: 12, entries:
  Array.from({ length: 12 }, (_, i) => ({ seq: i + 1, status: 'processed',
    deficit_candidate_only: true, checker_kind: 'x', shape_hash: 's',
    commitment_hash: 'h' + i })) };
const fd = engine.detectDeficits(fake);
ok('quest cluster', fd.quest_eligible === 1 && fd.clusters[0].count === 12 &&
  fd.clusters[0].training_eligible === false);
console.log(`promo5+engine tests: ${pass} pass / ${fail} fail`);
process.exit(fail ? 1 : 0);
