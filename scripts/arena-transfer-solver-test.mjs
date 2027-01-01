// Transfer solver tests: prompt-only parsing, ABSTAIN honesty, leak guard.
// Paraphrase cases are authored diagnostics, not held-out evidence.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const solver = require('../app/arena-transfer-solver.js');
const bench = require('../app/arena-transfer-bench.js');
let pass = 0, fail = 0;
const t = (name, ok) => { ok ? pass++ : fail++; if (!ok) console.log('FAIL', name); };

// One hand-computed case per domain (template phrasing).
t('calendar', solver.solve('What date is 10 days after 2027-01-25? Answer as YYYY-MM-DD.') === '2027-02-04');
t('calendar leap', solver.solve('What date is 1 days after 2028-02-28? Answer as YYYY-MM-DD.') === '2028-02-29');
t('fx', solver.solve('Convert 100 units at rate 1.5 with a 2% fee deducted after conversion. Answer the final amount rounded to 2 decimals.') === 147);
t('recipe', solver.solve('A recipe for 4 servings uses 200 g of flour. How many grams for 10 servings? Round to 2 decimals.') === 500);
t('dice higher', solver.solve('A fair 6-sided die (faces 1-6) is rolled once. What is the probability, as a percent rounded to 2 decimals, of rolling 5 or higher?') === 33.33);
t('map', solver.solve('On a map, 1 cm = 10 km. Two towns are 5 cm apart. Driving between them takes 2 hours. What is the average speed in km/h, rounded to 2 decimals?') === 25);
t('interest', solver.solve('A loan of 1000 at 5% simple interest per year is repaid in full after 3 years. What is the total repaid, rounded to 2 decimals?') === 1150);

// Paraphrase diagnostics (authored, not evidence).
t('calendar before', solver.solve('What date is 10 days before 2027-02-04?') === '2027-01-25');
t('dice lower', solver.solve('A fair 20-sided die is rolled. Probability of rolling 5 or lower, as a percent?') === 25);
t('interest only', solver.solve('A loan of 1000 at 5% simple interest per year, repaid after 3 years. How much interest is paid?') === 150);

// ABSTAIN honesty: unknown, ambiguous, impossible, empty.
t('unknown abstain', solver.solve('What is the capital of France?') === 'ABSTAIN');
t('empty abstain', solver.solve('') === 'ABSTAIN');
t('non-string abstain', solver.solve(null) === 'ABSTAIN');
t('impossible date abstain', solver.solve('What date is 5 days after 2027-02-30?') === 'ABSTAIN');
t('dice threshold out of range abstain',
  solver.solve('A fair 6-sided die is rolled. Probability of rolling 9 or higher?') === 'ABSTAIN');
t('ambiguous two domains abstain', solver.solve(
  'Convert 100 units at rate 2 with a 1% fee. Also a loan of 100 at 5% simple interest repaid in full after 2 years, total repaid?') === 'ABSTAIN');
t('fx fee unparseable abstain',
  solver.solve('Convert 100 units at rate 2 with a fee deducted.') === 'ABSTAIN');

// Leak guard: expected fields refuse the whole batch.
let refused = false;
try { solver.solveTasks([{ id: 'x', prompt: 'hi', expected: 1 }]); }
catch (e) { refused = /leak_guard/.test(e.message); }
t('leak guard refuses expected', refused);

// Solver source must not import the generator/bench.
const src = readFileSync(new URL('../app/arena-transfer-solver.js', import.meta.url), 'utf8');
t('solver does not import bench', !src.includes('arena-transfer-bench') && !src.includes('require('));

// Burned dummy-seed rehearsal shape: solver answers prompts only,
// scorer (separate module) judges. Rehearsal is not a claim.
const tasks = bench.generate(424242, 100);
const promptsOnly = tasks.map(({ id, domain, prompt }) => ({ id, domain, prompt }));
const result = solver.solveTasks(promptsOnly);
t('rehearsal answered all', result.summary.n === 600 && result.summary.abstain === 0);
const judged = bench.score(tasks, result.answers);
t('rehearsal meets bars (burned, not a claim)', judged.all_pass === true);
console.log('rehearsal overall', JSON.stringify(judged.overall));

// PowerShell encoding regression (2026-12-31 defect): UTF-16LE BOM,
// UTF-8 BOM, BOM-less UTF-16LE must all parse.
const { decodeJsonBytes } = await import('./arena-json-file.mjs');
const sample = JSON.stringify({tasks:[{id:'x',domain:'calendar',prompt:'p'}]});
t('utf16le bom parses', decodeJsonBytes(Buffer.concat([Buffer.from([0xff,0xfe]), Buffer.from(sample,'utf16le')])).tasks.length===1);
t('utf8 bom parses', decodeJsonBytes(Buffer.concat([Buffer.from([0xef,0xbb,0xbf]), Buffer.from(sample,'utf8')])).tasks.length===1);
t('utf16le no bom parses', decodeJsonBytes(Buffer.from(sample,'utf16le')).tasks.length===1);
t('plain utf8 parses', decodeJsonBytes(Buffer.from(sample,'utf8')).tasks.length===1);

console.log(`arena-transfer-solver-test: ${pass} pass / ${fail} fail`);
process.exit(fail ? 1 : 0);
