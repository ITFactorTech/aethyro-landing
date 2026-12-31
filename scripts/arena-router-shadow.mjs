// Arena router shadow — OFFLINE harness. Chain (cap41 head) stays sole
// authority; this script only compares. live_write=false, no network,
// no LLM, no app/ writes. Shadow SCORING is gated: --execute refuses
// unless Terry's tap is confirmed AND a seed commitment hash (recorded
// in the prereg amendment BEFORE corpus generation) matches the seed.
// Prereg: aethyro-arena-router-shadow-prereg-final-2026-12-30.md
// Rule v2 (stricter than cap22/24/25 draft v1): 0 deciders -> ABSTAIN;
// 1 decider -> its verdict; >1 deciders -> ABSTAIN + conflict flag,
// always (no specificity-gap, no unanimous-agree resolution).
import { createRequire } from 'module';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(HERE, '..', 'app');
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');

// Chain order, head first (traced from delegate requires, 2026-12-30):
// cap41..cap22, cap21, compose5, cap20, compose4, cap19, compose3,
// cap18, compose2, compose1, cap17..cap1, core.
const CHAIN = [];
for (let n = 41; n >= 22; n--) CHAIN.push('cap' + n);
CHAIN.push('cap21', 'compose5', 'cap20', 'compose4', 'cap19', 'compose3',
  'cap18', 'compose2', 'compose1');
for (let n = 17; n >= 1; n--) CHAIN.push('cap' + n);
CHAIN.push('core');
const FAMILIES = CHAIN.filter(f => f !== 'core'); // 46 checker families

const moduleFile = f => f === 'core' ? 'arena-core.js'
  : f === 'compose1' ? 'arena-compose.js' : `arena-${f}.js`;

// Verdict-kind ownership (from code): exact kind, or prefix_ + subkind.
// A family "decides" iff check() returns ANSWER/REJECT with a kind it
// owns; delegation verdicts carry the downstream family's kind.
const KIND_EXACT = {
  cap1: 'two_step_percent', cap2: 'fraction_arithmetic',
  cap3: 'exponentiation', cap4: 'unit_conversion',
  cap5: 'linear_equation', cap6: 'ratio_proportion', cap7: 'geometry',
  cap8: 'probability', cap9: 'statistics', cap10: 'sequences',
  cap11: 'logarithms', cap12: 'combinatorics', cap13: 'matrices',
  cap14: 'trigonometry_exact', cap15: 'vectors',
  cap16: 'complex_numbers', cap17: 'sets', cap18: 'propositional_logic',
  cap19: 'number_theory', cap20: 'linear_inequality',
  compose1: 'composition_bundle', compose2: 'composition_chained_result',
  compose3: 'composition_branching_join',
  compose4: 'composition_nested_fork_join',
  compose5: 'composition_double_nested_fork_join',
};
const KIND_PREFIX = {
  cap21: 'modular_', cap22: 'polynomial_', cap23: 'limit_',
  cap24: 'integral_', cap25: 'diffeq_', cap26: 'linalg_',
  cap27: 'graph_', cap28: 'formal_', cap29: 'algo_', cap30: 'ds_',
  cap31: 'bool_', cap32: 'bin_', cap33: 'ff_', cap34: 'crypto_',
  cap35: 'coding_', cap36: 'infotheory_', cap37: 'probdist_',
  cap38: 'bayes_', cap39: 'markov_', cap40: 'game_',
  cap41: 'optimization_',
};
const CORE_KINDS = ['area', 'arithmetic', 'pay', 'percent', 'speed'];
function ownsKind(fam, kind) {
  if (!kind) return false;
  if (fam === 'core') return CORE_KINDS.includes(kind);
  if (KIND_EXACT[fam]) return kind === KIND_EXACT[fam];
  if (KIND_PREFIX[fam]) return kind.startsWith(KIND_PREFIX[fam]);
  return false;
}

function buildRegistry() {
  const entries = CHAIN.map((fam, i) => {
    const file = moduleFile(fam);
    const bytes = fs.readFileSync(path.join(APP, file));
    const mod = require(path.join(APP, file));
    return {
      chain_position: i, family_id: fam,
      module: 'app/' + file, sha256: sha256(bytes),
      declared_family: mod.family || null,
      has_parse: typeof mod.parse === 'function',
      live_write: mod.live_write === true,
      kind_exact: KIND_EXACT[fam] || null,
      kind_prefix: KIND_PREFIX[fam] || null,
      kind_exact_set: fam === 'core' ? CORE_KINDS : null,
    };
  });
  const reg = {
    registry: 'arena-router-shadow-registry', version: 1,
    rule: 'v2-multi-match-abstain', chain_head: 'cap41',
    families: FAMILIES.length, entries,
  };
  reg.snapshot_sha256 = sha256(JSON.stringify(entries));
  return reg;
}

// Rule v2 resolution over deciders [{family, verdict, kind}].
export function resolve(deciders) {
  if (deciders.length === 0)
    return { verdict: 'ABSTAIN', branch: 'zero_decider', conflict: false };
  if (deciders.length === 1)
    return { verdict: deciders[0].verdict, branch: 'single_decider', conflict: false };
  return { verdict: 'ABSTAIN', branch: 'multi_match_abstain', conflict: true };
}

function loadModules() {
  const mods = {};
  for (const fam of CHAIN) mods[fam] = require(path.join(APP, moduleFile(fam)));
  return mods;
}

// Probe every family; decider = own-kind ANSWER/REJECT. Pattern match
// (parse non-null, where exported) recorded separately for capture audit.
export function probeAll(mods, text) {
  const deciders = [], pattern = [];
  for (const fam of FAMILIES) {
    const mod = mods[fam];
    if (typeof mod.parse === 'function') {
      let p = null; try { p = mod.parse(text); } catch (e) { p = null; }
      if (p) pattern.push(fam);
    }
    let r = null; try { r = mod.check(text); } catch (e) { r = null; }
    if (r && r.verdict !== 'ABSTAIN' && ownsKind(fam, r.kind))
      deciders.push({ family: fam, verdict: r.verdict, kind: r.kind });
  }
  return { deciders, pattern };
}

async function loadGenerators() {
  const gens = {};
  gens.cap1 = (await import('./arena-first-capability.mjs')).genSet;
  const c23 = await import('./arena-cap2-cap3.mjs');
  gens.cap2 = c23.genCap2; gens.cap3 = c23.genCap3;
  for (let n = 4; n <= 41; n++)
    gens['cap' + n] = (await import(`./arena-cap${n}.mjs`))['genCap' + n];
  gens.compose1 = (await import('./arena-compose.mjs')).genCompose;
  for (let n = 2; n <= 5; n++)
    gens['compose' + n] = (await import(`./arena-compose${n}.mjs`))['genCompose' + n];
  return gens;
}

// Frozen corpus spec (prereg §4): T0 50/family + T1 25/family over 46
// families = 3450 labelled rows. Organic/adversarial rows are declared
// in the tap amendment before generation; default declared count 0.
export const CORPUS_SPEC = { t0_per_family: 50, t1_per_family: 25, families: 46, total: 3450 };

export function scoreRows(mods, rows) {
  const head = mods.cap41;
  const s = {
    rows: rows.length, branches: {}, router_wrong: 0, router_wrong_pass: 0,
    chain_wrong: 0, chain_wrong_pass: 0, single_eq_chain: 0, single_rows: 0,
    multi_rows: 0, multi_resolved_non_abstain: 0,
    zero_rows: 0, zero_chain_non_abstain: 0, disagreements: [],
    foreign_pattern: 0, own_decide_by_family: {},
  };
  for (const row of rows) {
    const { deciders, pattern } = probeAll(mods, row.text);
    const r = resolve(deciders);
    const chain = head.check(row.text);
    s.branches[r.branch] = (s.branches[r.branch] || 0) + 1;
    const truth = row.consistent ? 'ANSWER' : 'REJECT';
    if (r.verdict !== 'ABSTAIN' && r.verdict !== truth) {
      s.router_wrong++;
      if (truth === 'REJECT' && r.verdict === 'ANSWER') s.router_wrong_pass++;
    }
    if (chain.verdict !== truth) {
      s.chain_wrong++;
      if (truth === 'REJECT' && chain.verdict === 'ANSWER') s.chain_wrong_pass++;
    }
    if (r.branch === 'single_decider') {
      s.single_rows++;
      if (r.verdict === chain.verdict) s.single_eq_chain++;
      const f = deciders[0].family;
      s.own_decide_by_family[f] = (s.own_decide_by_family[f] || 0) + 1;
    }
    if (r.branch === 'multi_match_abstain') {
      s.multi_rows++;
      if (r.verdict !== 'ABSTAIN') s.multi_resolved_non_abstain++;
    }
    if (r.branch === 'zero_decider') {
      s.zero_rows++;
      if (chain.verdict !== 'ABSTAIN') s.zero_chain_non_abstain++;
    }
    for (const p of pattern) if (p !== row.fam) s.foreign_pattern++;
    if (r.verdict !== chain.verdict && s.disagreements.length < 20)
      s.disagreements.push({ fam: row.fam, text: row.text, truth,
        router: r.verdict, branch: r.branch, chain: chain.verdict,
        deciders: deciders.map(d => d.family) });
  }
  return s;
}

export function evaluateGates(s, registryOk) {
  const gates = {
    G1_registry_hash_match: registryOk === true,
    G2_single_decider_equivalence_100pct:
      s.single_rows > 0 && s.single_eq_chain === s.single_rows,
    G3_multi_match_always_abstain: s.multi_resolved_non_abstain === 0,
    G4_router_wrong_pass_zero: s.router_wrong_pass === 0,
    G5_router_not_worse_than_chain:
      s.router_wrong <= s.chain_wrong && s.router_wrong_pass <= s.chain_wrong_pass,
    G6_zero_decider_chain_abstains: s.zero_chain_non_abstain === 0,
    G7_every_family_own_decides:
      FAMILIES.every(f => (s.own_decide_by_family[f] || 0) > 0),
  };
  gates.PASS = Object.values(gates).every(Boolean);
  return gates;
}

async function execute() {
  if (!process.argv.includes('--tap-confirmed')) {
    console.error('REFUSED: shadow scoring is gated on Terry tap. ' +
      'Re-run only after the tap, with --execute --tap-confirmed.');
    process.exit(2);
  }
  const seed = process.env.ARENA_ROUTER_SHADOW_SEED || '';
  const commitment = process.env.ARENA_ROUTER_SHADOW_SEED_SHA256 || '';
  if (!seed || sha256(seed) !== commitment) {
    console.error('REFUSED: seed missing or does not match the sha256 ' +
      'commitment recorded before corpus generation.');
    process.exit(2);
  }
  const reg = buildRegistry();
  const frozen = JSON.parse(fs.readFileSync(
    path.join(HERE, 'arena-router-registry.json'), 'utf8'));
  const registryOk = reg.snapshot_sha256 === frozen.snapshot_sha256;
  const gens = await loadGenerators();
  const rows = [];
  for (const fam of FAMILIES) {
    for (const t of gens[fam](`${seed}-${fam}-T0`, CORPUS_SPEC.t0_per_family, 'T0'))
      rows.push({ fam, form: 'T0', text: t.text, consistent: t.consistent });
    for (const t of gens[fam](`${seed}-${fam}-T1`, CORPUS_SPEC.t1_per_family, 'T1'))
      rows.push({ fam, form: 'T1', text: t.text, consistent: t.consistent });
  }
  const corpusSha = sha256(rows.map(r => r.fam + '|' + r.form + '|' + r.text +
    '|' + r.consistent).join('\n'));
  const mods = loadModules();
  const stats = scoreRows(mods, rows);
  const gates = evaluateGates(stats, registryOk);
  const receipt = {
    arm: 'arena-router-shadow', rule: 'v2-multi-match-abstain',
    executed_at: new Date().toISOString(), live_write: false,
    registry_snapshot_sha256: reg.snapshot_sha256, registry_ok: registryOk,
    seed_sha256: commitment, seed_revealed: seed,
    corpus: { ...CORPUS_SPEC, rows: rows.length, sha256: corpusSha },
    stats, gates, verdict: gates.PASS ? 'PASS' : 'FAIL',
    authority: 'chain cap41 head remained sole authority; shadow comparison only',
    swap_authorized: false,
  };
  const out = path.join(HERE, 'arena-router-shadow-receipt.json');
  fs.writeFileSync(out, JSON.stringify(receipt, null, 1) + '\n');
  console.log(JSON.stringify(receipt, null, 1));
  process.exit(gates.PASS ? 0 : 1);
}

function unit() {
  const D = (family, verdict) => ({ family, verdict, kind: 'dummy' });
  const cases = [
    [[], 'ABSTAIN', 'zero_decider'],
    [[D('a', 'ANSWER')], 'ANSWER', 'single_decider'],
    [[D('a', 'REJECT')], 'REJECT', 'single_decider'],
    [[D('a', 'ANSWER'), D('b', 'ANSWER')], 'ABSTAIN', 'multi_match_abstain'],
    [[D('a', 'ANSWER'), D('b', 'REJECT')], 'ABSTAIN', 'multi_match_abstain'],
    [[D('a', 'REJECT'), D('b', 'REJECT'), D('c', 'REJECT')], 'ABSTAIN', 'multi_match_abstain'],
  ];
  let fail = 0;
  for (const [deciders, verdict, branch] of cases) {
    const r = resolve(deciders);
    if (r.verdict !== verdict || r.branch !== branch) {
      fail++; console.error('UNIT FAIL resolve', deciders, r);
    }
  }
  // Dummy gate evaluation: synthetic stats, no real corpus.
  const dummyStats = { single_rows: 10, single_eq_chain: 10,
    multi_resolved_non_abstain: 0, router_wrong: 0, router_wrong_pass: 0,
    chain_wrong: 0, chain_wrong_pass: 0, zero_chain_non_abstain: 0,
    own_decide_by_family: Object.fromEntries(FAMILIES.map(f => [f, 1])) };
  if (!evaluateGates(dummyStats, true).PASS) { fail++; console.error('UNIT FAIL gates pass-case'); }
  const badStats = { ...dummyStats, router_wrong_pass: 1 };
  if (evaluateGates(badStats, true).PASS) { fail++; console.error('UNIT FAIL gates wrong-pass-case'); }
  // Registry snapshot self-consistency + dummy-input module sanity
  // (nonsense text only; not corpus scoring).
  const reg = buildRegistry();
  const frozenPath = path.join(HERE, 'arena-router-registry.json');
  let registryMatch = null;
  if (fs.existsSync(frozenPath))
    registryMatch = JSON.parse(fs.readFileSync(frozenPath, 'utf8'))
      .snapshot_sha256 === reg.snapshot_sha256;
  const mods = loadModules();
  const nonsense = probeAll(mods, 'zzz not a claim zzz');
  if (nonsense.deciders.length !== 0) { fail++; console.error('UNIT FAIL nonsense deciders', nonsense); }
  if (mods.cap41.check('zzz not a claim zzz').verdict !== 'ABSTAIN') {
    fail++; console.error('UNIT FAIL chain nonsense not ABSTAIN');
  }
  console.log(JSON.stringify({
    unit: fail === 0 ? 'PASS' : 'FAIL', dummy_cases: cases.length,
    families: FAMILIES.length, chain_length: CHAIN.length,
    registry_snapshot_sha256: reg.snapshot_sha256,
    registry_matches_frozen_file: registryMatch,
    shadow_scoring_executed: false,
  }, null, 1));
  process.exit(fail === 0 ? 0 : 1);
}

if (process.argv.includes('--snapshot')) {
  const reg = buildRegistry();
  fs.writeFileSync(path.join(HERE, 'arena-router-registry.json'),
    JSON.stringify(reg, null, 1) + '\n');
  console.log('registry snapshot', reg.snapshot_sha256,
    'families', reg.families, 'entries', reg.entries.length);
} else if (process.argv.includes('--execute')) {
  execute();
} else if (process.argv.includes('--unit')) {
  unit();
} else {
  console.log('usage: --unit (dummy tests) | --snapshot (registry freeze) | ' +
    '--execute --tap-confirmed (GATED shadow scoring, Terry tap only)');
}
