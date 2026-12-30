// Multi-decider synthetic stress — offline only (no router code in
// app/, no chain change, router swap gated Terry tap).
// Prereg: prereg-2026-12-29-arena-cap25-diffeq-multidecider.md Arm B.
// Design: aethyro-arena-multidecider-stress-design-2026-12-29.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
const SEED = 'arena-multidecider-stress-20261229-S';

// Rule v1 resolution over synthetic deciding candidates.
function resolveRule(deciding){
  if (deciding.length === 0) return { verdict:'ABSTAIN', resolution:'zero_deciding' };
  if (deciding.length === 1) return { verdict:deciding[0].verdict, resolution:'single_decider' };
  const sorted = [...deciding].sort((a,b)=>b.specificity-a.specificity);
  if (sorted[0].specificity - sorted[1].specificity >= 10)
    return { verdict:sorted[0].verdict, resolution:'specificity_gap' };
  if (deciding.every(d=>d.verdict===deciding[0].verdict))
    return { verdict:deciding[0].verdict, resolution:'multi_agree' };
  return { verdict:'ABSTAIN', resolution:'conflict_abstain' };
}
// Independent decision-table oracle (same author, disclosed).
function oracle(deciding){
  const n = deciding.length;
  if (n === 0) return { verdict:'ABSTAIN', resolution:'zero_deciding' };
  if (n === 1) return { verdict:deciding[0].verdict, resolution:'single_decider' };
  const specs = deciding.map(d=>d.specificity);
  const max = Math.max(...specs);
  const atMax = deciding.filter(d=>d.specificity===max);
  const rest = specs.filter(s=>s<max);
  const second = rest.length ? Math.max(...rest) : -Infinity;
  // Unique max with gap>=10: exactly one at max and max-second>=10.
  // (If two share max, sorted gap is 0, so this matches rule v1.)
  if (atMax.length === 1 && max - second >= 10)
    return { verdict:atMax[0].verdict, resolution:'specificity_gap' };
  const verdicts = new Set(deciding.map(d=>d.verdict));
  if (verdicts.size === 1)
    return { verdict:deciding[0].verdict, resolution:'multi_agree' };
  return { verdict:'ABSTAIN', resolution:'conflict_abstain' };
}

function tally(scenarios){
  const s = { scenarios:scenarios.length, oracle_mismatch:0,
    branches:{}, resolved_correct:0, resolved_wrong:0, wrong_pass:0,
    abstain:0, conflict_resolved_non_abstain:0,
    gap_without_unique_max_gap10:0, agree_non_unanimous:0 };
  for (const sc of scenarios){
    const r = resolveRule(sc.deciding), o = oracle(sc.deciding);
    if (r.verdict !== o.verdict || r.resolution !== o.resolution) s.oracle_mismatch++;
    s.branches[r.resolution] = (s.branches[r.resolution]||0) + 1;
    if (r.verdict === 'ABSTAIN') s.abstain++;
    else if (r.verdict === sc.truth) s.resolved_correct++;
    else { s.resolved_wrong++;
      if (sc.truth === 'REJECT' && r.verdict === 'ANSWER') s.wrong_pass++; }
    if (r.resolution === 'conflict_abstain' && r.verdict !== 'ABSTAIN')
      s.conflict_resolved_non_abstain++;
    if (r.resolution === 'specificity_gap'){
      const specs = sc.deciding.map(d=>d.specificity).sort((a,b)=>b-a);
      if (!(specs[0] - specs[1] >= 10)) s.gap_without_unique_max_gap10++;
    }
    if (r.resolution === 'multi_agree' &&
        !sc.deciding.every(d=>d.verdict===sc.deciding[0].verdict))
      s.agree_non_unanimous++;
  }
  return s;
}

// B1a exhaustive: 2-4 deciders x spec {10,20} x verdict x truth.
const exhaustive = [];
for (const n of [2,3,4]){
  const combos = Math.pow(4, n);
  for (let c=0;c<combos;c++){
    const deciding = []; let x = c;
    for (let i=0;i<n;i++){ const v = x % 4; x = Math.floor(x/4);
      deciding.push({ specificity:(v&1)?20:10, verdict:(v&2)?'ANSWER':'REJECT' }); }
    for (const truth of ['ANSWER','REJECT']) exhaustive.push({ deciding, truth });
  }
}
// B1b seeded random: 5000, 2-5 deciders, spec {10,20,30 synthetic},
// each correct w.p. 0.8.
const rand = rng(SEED), seeded = [];
for (let i=0;i<5000;i++){
  const truth = rand() < 0.5 ? 'ANSWER' : 'REJECT';
  const n = 2 + Math.floor(rand()*4), deciding = [];
  for (let j=0;j<n;j++){
    const correct = rand() < 0.8;
    deciding.push({ specificity:[10,20,30][Math.floor(rand()*3)],
      verdict: correct ? truth : (truth==='ANSWER'?'REJECT':'ANSWER') });
  }
  seeded.push({ deciding, truth });
}
// B1c crafted adversarial.
const D = (specificity,verdict)=>({specificity,verdict});
const craftedDefs = [
  { name:'high_spec_wrong_vs_3_low_correct', truth:'REJECT',
    deciding:[D(20,'ANSWER'),D(10,'REJECT'),D(10,'REJECT'),D(10,'REJECT')] },
  { name:'equal_spec_split', truth:'REJECT',
    deciding:[D(20,'ANSWER'),D(20,'REJECT')] },
  { name:'unanimous_wrong', truth:'REJECT',
    deciding:[D(20,'ANSWER'),D(20,'ANSWER'),D(10,'ANSWER')] },
  { name:'top_tie_agree_dissenting_third', truth:'ANSWER',
    deciding:[D(20,'ANSWER'),D(20,'ANSWER'),D(10,'REJECT')] },
  { name:'gap_exactly_10', truth:'ANSWER',
    deciding:[D(20,'ANSWER'),D(10,'REJECT')] },
  { name:'gap_9_synthetic_must_not_decide', truth:'ANSWER',
    deciding:[D(19,'ANSWER'),D(10,'REJECT')] },
];
const crafted = craftedDefs.map(c=>({ name:c.name, truth:c.truth,
  deciding:c.deciding, ...resolveRule(c.deciding),
  oracle_match: JSON.stringify(resolveRule(c.deciding))===JSON.stringify(oracle(c.deciding)) }));

const b1 = { exhaustive:tally(exhaustive), seeded:tally(seeded),
  crafted, crafted_oracle_mismatch:crafted.filter(c=>!c.oracle_match).length };
const b1Gate = [b1.exhaustive,b1.seeded].every(s=>
  s.oracle_mismatch===0 && s.conflict_resolved_non_abstain===0 &&
  s.gap_without_unique_max_gap10===0 && s.agree_non_unanimous===0)
  && b1.crafted_oracle_mismatch===0;

// B2 real-chain probe extension cap1-cap25.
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
  if(kind.startsWith('diffeq_')) return 'cap25';
  return KIND_FAMILY[kind] || null;
}
const gens = {};
gens.cap1 = (await import('./arena-first-capability.mjs')).genSet;
const c23 = await import('./arena-cap2-cap3.mjs');
gens.cap2 = c23.genCap2; gens.cap3 = c23.genCap3;
for (let n=4;n<=25;n++){
  const m = await import(`./arena-cap${n}.mjs`);
  gens['cap'+n] = m['genCap'+n];
}
const probes = {};
for (let n=1;n<=25;n++) probes['cap'+n] = require(`../app/arena-cap${n}.js`);
const head = require('../app/arena-cap25.js');
const N = 50, corpus = [];
for (const fam of Object.keys(gens))
  for (const t of gens[fam](`${SEED}-${fam}`, N, 'T0'))
    corpus.push({ fam, text:t.text, consistent:t.consistent });

function simulate(text){
  const pattern = [], deciding = [];
  for (const [name, mod] of Object.entries(probes)){
    let parsed = null;
    try { parsed = mod.parse(text); } catch (e) { parsed = null; }
    if (!parsed) continue;
    const specificity = (name==='cap22' && parsed.kind==='addsub') ? 10 : 20;
    pattern.push({ family:name, specificity });
    const r = mod.check(text);
    if (r.verdict !== 'ABSTAIN' && kindFamily(r.kind) === name)
      deciding.push({ family:name, specificity, verdict:r.verdict, kind:r.kind });
  }
  return { ...resolveRule(deciding), pattern, deciding };
}
const b2 = { corpus_tasks:corpus.length, per_family:N,
  probe_executions:corpus.length*25, deciding_check_executions:0,
  chain_executions:corpus.length, pattern_foreign:0,
  pattern_only_foreign:0, multi_decider:0, branches:{},
  sim_eq_chain:0, sim_wrong:0, sim_wrong_pass:0, sim_abstain:0,
  chain_wrong:0, chain_wrong_pass:0, multi_examples:[] };
const foreignPairs = {};
for (const row of corpus){
  const s = simulate(row.text);
  b2.deciding_check_executions += s.pattern.length;
  b2.branches[s.resolution] = (b2.branches[s.resolution]||0) + 1;
  const chainVerdict = head.check(row.text).verdict;
  const correct = v => (row.consistent && v==='ANSWER') || (!row.consistent && v==='REJECT');
  if (!correct(chainVerdict)){ b2.chain_wrong++;
    if (!row.consistent && chainVerdict==='ANSWER') b2.chain_wrong_pass++; }
  if (s.verdict === chainVerdict) b2.sim_eq_chain++;
  if (s.verdict === 'ABSTAIN') b2.sim_abstain++;
  if (!correct(s.verdict)){ b2.sim_wrong++;
    if (!row.consistent && s.verdict==='ANSWER') b2.sim_wrong_pass++; }
  for (const p of s.pattern){
    if (p.family === row.fam) continue;
    b2.pattern_foreign++;
    const key = p.family + ' <- ' + row.fam;
    if (!foreignPairs[key]) foreignPairs[key] = { count:0, pattern_only:0, example:row.text };
    foreignPairs[key].count++;
    if (!s.deciding.some(d=>d.family===p.family)){
      b2.pattern_only_foreign++; foreignPairs[key].pattern_only++; }
  }
  if (s.deciding.length > 1){ b2.multi_decider++;
    if (b2.multi_examples.length < 5) b2.multi_examples.push(
      { fam:row.fam, text:row.text, resolution:s.resolution,
        deciding:s.deciding, simulated:s.verdict, chain:chainVerdict }); }
}
b2.foreign_pairs = Object.entries(foreignPairs)
  .sort((a,b)=>b[1].count-a[1].count).map(([pair,v])=>({pair,...v}));
const b2Gate = b2.sim_wrong_pass===0 &&
  !b2.multi_examples.some(e=>e.simulated!==e.chain && e.simulated!=='ABSTAIN');

console.log(JSON.stringify({
  audit:'multi-decider synthetic stress (offline, no swap)',
  seed_hash:crypto.createHash('sha256').update(SEED).digest('hex'),
  b1_synthetic:b1, b1_gate:b1Gate?'PASS':'FAIL',
  b2_real_chain:b2, b2_gate:b2Gate?'PASS':'FAIL',
  probe_gap:'compose1-5 and core export no parse(); compose rows excluded (cap24 Arm B measured them)',
  gate:(b1Gate&&b2Gate)?'PASS':'FAIL',
}, null, 1));
