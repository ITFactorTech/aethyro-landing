import { createRequire } from 'module';
import { genPromo6, runScoring } from './arena-promo6.mjs';
const require = createRequire(import.meta.url);
const promo6 = require('../app/arena-promo6.js');
const promo5 = require('../app/arena-promo5.js');
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('FAIL', name)); };

// Kleene group OR / bundle AND
const S = v => ({ verdict: v });
ok('group any answer', promo6.groupVerdict([S('REJECT'), S('ANSWER')]) === 'ANSWER');
ok('group both reject', promo6.groupVerdict([S('REJECT'), S('REJECT')]) === 'REJECT');
ok('group abstain', promo6.groupVerdict([S('REJECT'), S('ABSTAIN')]) === 'ABSTAIN');
ok('and any reject', promo6.andVerdict(['ANSWER', 'REJECT', 'ANSWER', 'ANSWER']) === 'REJECT');
ok('and all answer', promo6.andVerdict(['ANSWER', 'ANSWER', 'ANSWER', 'ANSWER']) === 'ANSWER');
ok('and abstain', promo6.andVerdict(['ANSWER', 'ABSTAIN', 'ANSWER', 'ANSWER']) === 'ABSTAIN');
// Malformed parenthesized abstains, no delegation
ok('one group abstain', promo6.check('(1 + 1 = 2 OR 2 + 2 = 4) AND 3 + 3 = 6').verdict === 'ABSTAIN');
ok('three groups abstain', promo6.check('(a OR b) AND (c OR d) AND (e OR f) AND g').verdict === 'ABSTAIN');
ok('group of three abstain', promo6.check('(a OR b OR c) AND (d OR e) AND f AND g').verdict === 'ABSTAIN');
ok('empty atom abstain', promo6.check('(a OR b) AND (c OR d) AND  AND g').verdict === 'ABSTAIN');
// Non-parenthesized delegates to promo5 (superset)
ok('delegate parity', promo6.check('12 * 7 = 84').verdict === promo5.check('12 * 7 = 84').verdict);
// Generator shape + baseline lacks + candidate decides (burned dummy seed)
const tasks = genPromo6('promo6-test-BURNED', 40, 'T0');
ok('gen 40', tasks.length === 40);
ok('gen form', tasks.every(t => t.text.split(' AND ').length === 4 &&
  t.text.startsWith('(')));
ok('gen balance', tasks.filter(t => t.consistent).length === 20);
ok('baseline abstains all', tasks.every(t => promo5.check(t.text).verdict === 'ABSTAIN'));
ok('candidate correct all', tasks.every(t =>
  promo6.check(t.text).verdict === (t.consistent ? 'ANSWER' : 'REJECT')));
const t1 = genPromo6('promo6-test-BURNED-t1', 40, 'T1');
ok('transfer correct all', t1.every(t =>
  promo6.check(t.text).verdict === (t.consistent ? 'ANSWER' : 'REJECT')));
// Full dummy scoring arms (burned, not a claim)
const out = runScoring('promo6-dummy-rehearsal-BURNED-20261231');
ok('baseline 0/400', out.arms.baseline.counts.correct_pass === 0 && out.arms.baseline.counts.abstained === 400);
ok('candidate 400/400', out.arms.candidate.counts.correct_pass === 400 && out.arms.candidate.counts.wrong_pass === 0);
ok('transfer 200/200', out.arms.transfer.counts.correct_pass === 200 && out.arms.transfer.counts.wrong_pass === 0);
ok('retention 200/200', out.arms.retention_immediate.counts.correct_pass === 200);
console.log(`arena-promo6-test: ${pass} pass / ${fail} fail`);
process.exit(fail ? 1 : 0);
