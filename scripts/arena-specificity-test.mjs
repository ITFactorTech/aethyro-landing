// Ambiguity specificity rule v1 — offline simulation only (no router
// code in app/, no chain change, router swap gated Terry tap).
// Prereg: prereg-2026-12-29-arena-cap24-integrals-specificity.md Arm B.
// Design: aethyro-arena-ambiguity-specificity-design-2026-12-29.md
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const AUDIT_SEED = 'arena-specificity-audit-20261229-A';
const N = 50;

// Kind registry fixed from code (prereg Arm B): verdict kind -> family.
const KIND_FAMILY = {
  two_step_percent:'cap1', fraction_arithmetic:'cap2', exponentiation:'cap3',
  unit_conversion:'cap4', linear_equation:'cap5', ratio_proportion:'cap6',
  geometry:'cap7', probability:'cap8', statistics:'cap9', sequences:'cap10',
  logarithms:'cap11', combinatorics:'cap12', matrices:'cap13',
  trigonometry_exact:'cap14', vectors:'cap15', complex_numbers:'cap16',
  sets:'cap17', propositional_logic:'cap18', number_theory:'cap19',
  linear_inequality:'cap20',
};
function kindFamily(kind){
  if(!kind) return null;
  if(kind.startsWith('modular_')) return 'cap21';
  if(kind.startsWith('polynomial_')) return 'cap22';
  if(kind.startsWith('limit_')) return 'cap23';
  if(kind.startsWith('integral_')) return 'cap24';
  return KIND_FAMILY[kind] || null;
}

const gens = {};
gens.cap1 = (await import('./arena-first-capability.mjs')).genSet;
const c23 = await import('./arena-cap2-cap3.mjs');
gens.cap2 = c23.genCap2; gens.cap3 = c23.genCap3;
for (const n of [4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24]) {
  const m = await import(`./arena-cap${n}.mjs`);
  gens['cap'+n] = m['genCap'+n];
}
for (const n of [1,2,3,4,5]) {
  const m = await import(n===1 ? './arena-compose.mjs' : `./arena-compose${n}.mjs`);
  gens['compose'+n] = m[n===1 ? 'genCompose' : 'genCompose'+n];
}
const families = Object.keys(gens);
const probes = {};
for (let n=1;n<=24;n++) probes['cap'+n] = require(`../app/arena-cap${n}.js`);
const head = require('../app/arena-cap24.js');

const corpus = [];
for (const fam of families) {
  const tasks = gens[fam](`${AUDIT_SEED}-${fam}`, N, 'T0');
  for (const t of tasks) corpus.push({ fam, text:t.text, consistent:t.consistent });
}

function simulate(text){
  const pattern = [], deciding = [];
  for (const [name, mod] of Object.entries(probes)) {
    let parsed = null;
    try { parsed = mod.parse(text); } catch (e) { parsed = null; }
    if (!parsed) continue;
    // Specificity declared: generic parenthesised addsub = 10, else 20.
    const specificity = (name==='cap22' && parsed.kind==='addsub') ? 10 : 20;
    pattern.push({ family:name, specificity });
    const r = mod.check(text);
    if (r.verdict !== 'ABSTAIN' && kindFamily(r.kind) === name)
      deciding.push({ family:name, specificity, verdict:r.verdict, kind:r.kind });
  }
  let verdict, resolution;
  if (deciding.length === 0) { verdict='ABSTAIN'; resolution='zero_deciding'; }
  else if (deciding.length === 1) { verdict=deciding[0].verdict; resolution='single_decider'; }
  else {
    const sorted = [...deciding].sort((a,b)=>b.specificity-a.specificity);
    if (sorted[0].specificity - sorted[1].specificity >= 10) {
      verdict=sorted[0].verdict; resolution='specificity_gap';
    } else if (deciding.every(d=>d.verdict===deciding[0].verdict)) {
      verdict=deciding[0].verdict; resolution='multi_agree';
    } else { verdict='ABSTAIN'; resolution='conflict_abstain'; }
  }
  return { verdict, resolution, pattern, deciding };
}

// Known-ambiguity unit examples (prereg Arm B).
const unitExamples = [
  '(-2 - 2i) + (-9 + 8i) = (-11 + 6i)',
  '(0, 7) + (-5, 7) = (-5, 14)',
  '(x + 2) + (x + 3) = 2x + 5',
  'integral from 0 to 2 of (3x^2) dx = 8',
  'lim x->2 ((x^2 - 4)/(x - 2)) = 4',
].map(text => { const s = simulate(text);
  return { text, simulated:s.verdict, resolution:s.resolution,
    pattern:s.pattern.map(p=>p.family), deciding:s.deciding.map(d=>d.family),
    chain:head.check(text).verdict }; });

let probeExec=0, decidingCheckExec=0;
const stats = { cap_rows:0, compose_rows:0, pattern_foreign:0,
  pattern_only_foreign:0, multi_decider:0, conflict_abstain:0,
  specificity_gap:0, multi_agree:0, sim_wrong:0, sim_wrong_pass:0,
  sim_abstain_cap:0, sim_eq_chain_cap:0, compose_sim_abstain:0,
  chain_wrong:0, chain_wrong_pass:0 };
const foreignPairs = {}, multiExamples = [], wrongExamples = [];
for (const row of corpus) {
  const isCompose = row.fam.startsWith('compose');
  if (isCompose) stats.compose_rows++; else stats.cap_rows++;
  probeExec += Object.keys(probes).length;
  const s = simulate(row.text);
  decidingCheckExec += s.pattern.length;
  const chainVerdict = head.check(row.text).verdict;
  const correct = v => (row.consistent && v==='ANSWER') || (!row.consistent && v==='REJECT');
  if (!correct(chainVerdict)) { stats.chain_wrong++;
    if (!row.consistent && chainVerdict==='ANSWER') stats.chain_wrong_pass++; }
  for (const p of s.pattern) {
    if (p.family === row.fam) continue;
    stats.pattern_foreign++;
    const key = p.family + ' <- ' + row.fam;
    if (!foreignPairs[key]) foreignPairs[key] = { count:0, pattern_only:0, example:row.text };
    foreignPairs[key].count++;
    if (!s.deciding.some(d=>d.family===p.family)) {
      stats.pattern_only_foreign++; foreignPairs[key].pattern_only++;
    }
  }
  if (s.deciding.length > 1) { stats.multi_decider++;
    if (multiExamples.length < 5) multiExamples.push(
      { fam:row.fam, text:row.text, resolution:s.resolution,
        deciding:s.deciding, simulated:s.verdict, chain:chainVerdict }); }
  if (s.resolution==='conflict_abstain') stats.conflict_abstain++;
  if (s.resolution==='specificity_gap') stats.specificity_gap++;
  if (s.resolution==='multi_agree') stats.multi_agree++;
  if (isCompose) { if (s.verdict==='ABSTAIN') stats.compose_sim_abstain++; }
  else {
    if (s.verdict===chainVerdict) stats.sim_eq_chain_cap++;
    if (s.verdict==='ABSTAIN') stats.sim_abstain_cap++;
    if (!correct(s.verdict)) { stats.sim_wrong++;
      if (!row.consistent && s.verdict==='ANSWER') stats.sim_wrong_pass++;
      if (wrongExamples.length < 5) wrongExamples.push(
        { fam:row.fam, text:row.text, consistent:row.consistent,
          simulated:s.verdict, chain:chainVerdict, resolution:s.resolution }); }
  }
}
const gatePass = stats.sim_wrong_pass===0 &&
  !multiExamples.some(e=>e.resolution!=='conflict_abstain' &&
    e.simulated!==e.chain && e.simulated!=='ABSTAIN');
console.log(JSON.stringify({
  audit:'ambiguity specificity rule v1 simulation (offline, no swap)',
  seed_hash:crypto.createHash('sha256').update(AUDIT_SEED).digest('hex'),
  families, corpus_tasks:corpus.length, per_family:N,
  probes:Object.keys(probes), probe_executions:probeExec,
  deciding_check_executions:decidingCheckExec, chain_executions:corpus.length,
  probe_gap:'compose1-5 and core export no parse(); compose rows simulate ABSTAIN, excluded from equivalence denominator',
  unit_examples:unitExamples, stats,
  foreign_pairs:Object.entries(foreignPairs).sort((a,b)=>b[1].count-a[1].count)
    .map(([pair,v])=>({pair,...v})),
  multi_decider_examples:multiExamples, wrong_examples:wrongExamples,
  gate: gatePass ? 'PASS' : 'FAIL',
}, null, 1));
process.exit(gatePass ? 0 : 1);
