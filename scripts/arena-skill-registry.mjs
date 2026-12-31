// Build the Arena Verified Skill Registry (local draft, no live write).
// Prereg: docs/arena-skill-registry-prereg-2026-12-30.md
// Indexes existing records only — creates no evidence, scores nothing,
// promotes nothing. Independently recomputes per record: mechanism file
// hash vs the hash frozen in the record, ledger entry-hash chain, state
// vs events, tier agreement. Any mismatch: refuse to emit (fail closed).
// Usage: node scripts/arena-skill-registry.mjs [--check]
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const registry = require('../app/arena-skill-registry.js');
const ledger = require('../app/arena-ledger.js');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'app/arena-skill-registry.json');
const PHASE0 = '38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b';

const SOURCES = [];
for (let n = 1; n <= 41; n++) SOURCES.push({ kind: 'cap', file: `app/arena-cap${n}-record.json` });
for (let n = 1; n <= 5; n++)
  SOURCES.push({ kind: 'compose', file: n === 1 ? 'app/arena-compose-record.json' : `app/arena-compose${n}-record.json` });
for (let n = 1; n <= 6; n++)
  SOURCES.push({ kind: 'promo', file: `app/arena-promo${n}-record.json` });
SOURCES.push({ kind: 'promo', file: 'app/arena-promo-ultimate-record.json' });
const EXCLUDED = [
  { file: 'app/arena-capture-audit-record.json', reason: 'audit record, not a capability acquisition' },
  { file: 'app/arena-custody-rehearsal-record.json', reason: 'rehearsal-only, dummy seed burned, never evidence' },
  { file: 'app/arena-ledger-audit-record.json', reason: 'audit record, not a capability acquisition' },
  { file: 'app/arena-multidecider-record.json', reason: 'stress record, not a capability acquisition' },
  { file: 'app/arena-specificity-record.json', reason: 'specificity record, not a capability acquisition' },
];

const sha256File = (rel) => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, rel))).digest('hex');
const counts = (p) => ({ n: p.n, fully_completed: p.fully_completed, correct_pass: p.correct_pass,
  wrong_pass: p.wrong_pass, abstained: p.abstained });

function buildEntry({ kind, file }) {
  const problems = [];
  const raw = fs.readFileSync(path.join(root, file));
  const record = JSON.parse(raw.toString('utf8'));
  const ev = Object.fromEntries(record.events.map((e) => [e.type, e]));
  const rec = ev.CAPABILITY_CANDIDATE_RECORDED, base = ev.BASELINE_EVALUATED,
    cand = ev.CANDIDATE_EVALUATED, out = ev.CAPABILITY_OUTCOME_ASSIGNED;
  if (!rec || !base || !cand || !out) problems.push('missing_core_event');
  if (record.events.length !== 4) problems.push('events_not_4');
  const id = record.record;
  if (!id || record.state.capability_id !== id) problems.push('id_state_mismatch');
  if (record.events.some((e) => e.capability_id !== id)) problems.push('event_id_mismatch');
  // Tier: candidate-recorded and outcome events must agree; promos all four.
  const tier = out?.payload.tier;
  if (rec?.payload.tier !== tier) problems.push('tier_disagreement_recorded_vs_outcome');
  if (tier === 'promotion' && record.events.some((e) => e.payload.tier !== 'promotion'))
    problems.push('promotion_tier_not_on_all_events');
  if (rec?.payload.phase0_sha256 !== PHASE0) problems.push('phase0_hash_mismatch');
  // Mechanism hash frozen in record vs current file on disk.
  const [mechPath, mechHash] = String(rec?.payload.mechanism || '').split('@sha256:');
  const mechVerified = !!mechPath && fs.existsSync(path.join(root, mechPath)) &&
    sha256File(mechPath) === mechHash;
  if (!mechVerified) problems.push('mechanism_hash_mismatch_current_file');
  // Ledger chain recomputed from scratch (canonical JSON + sha256).
  let chainOk = true, prev = 'GENESIS';
  for (const e of record.events) {
    const body = { schema_version: e.schema_version, validator_version: e.validator_version,
      type: e.type, capability_id: e.capability_id, payload: e.payload,
      timestamp: e.timestamp, prev_hash: e.prev_hash };
    if (e.prev_hash !== prev || e.hash_alg !== 'sha256' ||
        ledger.hash(ledger.canonical(body)).hex !== e.entry_hash) chainOk = false;
    prev = e.entry_hash;
  }
  if (!chainOk || record.chain?.ok !== true) problems.push('chain_recompute_failed');
  // State projection vs events.
  const st = record.state;
  if (st.baseline_determination !== base?.payload.determination ||
      st.candidate_determination !== cand?.payload.determination ||
      st.capability_outcome !== out?.payload.outcome ||
      st.mechanism !== rec?.payload.mechanism ||
      st.threshold_ref !== rec?.payload.threshold_ref) problems.push('state_projection_mismatch');
  if (record.negative_control_rejected !== true) problems.push('negative_control_missing');

  const entry = {
    capability_id: id,
    kind,
    evidence_tier: tier,
    tier_label: tier === 'promotion'
      ? 'PROMOTION TIER — Terry-held seed custody, reveal_verified against pre-scoring commitment; not public, promotion: none'
      : 'PILOT TIER — not promotion-tier, not a public claim',
    outcome: out?.payload.outcome,
    claim_scope: 'bounded_family_only',
    public_claim: false,
    live_write: false,
    promotion_state: st.promotion_state,
    retention_status: st.retention_status,
    threshold_ref: rec?.payload.threshold_ref,
    ceiling: out?.payload.ceiling,
    mechanism: { path: mechPath, sha256: mechHash, verified_current_file: mechVerified },
    record: { path: file, file_sha256: crypto.createHash('sha256').update(raw).digest('hex'),
      ledger_head_hash: record.events.at(-1)?.entry_hash, events: record.events.length,
      chain_recomputed_ok: chainOk },
    receipts: { record: file, mechanism: mechPath },
    negative_control_rejected: record.negative_control_rejected === true,
    baseline: { determination: base?.payload.determination, system: base?.payload.system || null,
      counts: counts(base.payload),
      ...(base.payload.seed_hash ? { seed_hash: base.payload.seed_hash } : {}),
      ...(base.payload.set_hash ? { set_hash: base.payload.set_hash } : {}) },
    candidate: { determination: cand?.payload.determination, counts: counts(cand.payload),
      ...(cand.payload.seed_hash ? { seed_hash: cand.payload.seed_hash } : {}),
      ...(cand.payload.set_hash ? { set_hash: cand.payload.set_hash } : {}),
      ...(cand.payload.generator_defect ? { generator_defect: cand.payload.generator_defect } : {}),
      ...(cand.payload.iteration1_fail ? { iteration1_fail: cand.payload.iteration1_fail } : {}),
      transfer: cand.payload.transfer || null,
      retention_immediate: cand.payload.retention_immediate || null },
  };
  if (tier === 'promotion') {
    const rc = rec.payload.custody || {}, bc = base.payload.custody || {}, cc = cand.payload.custody || {};
    entry.custody = {
      option: rc.option, context: rc.context, seed_commitment: rc.seed_commitment,
      commitment_received: rc.commitment_received,
      commitments_match: !!rc.seed_commitment &&
        rc.seed_commitment === bc.seed_commitment && rc.seed_commitment === cc.seed_commitment,
      reveal_verified: bc.reveal_verified === true && cc.reveal_verified === true,
      seed_seen_by_mira: bc.seed_seen_by_mira,
      scoring_run: bc.scoring_run === true && cc.scoring_run === true,
      scoring_run_locally_by: bc.scoring_run_locally_by || null,
      scoring_timestamp: bc.scoring_timestamp || null,
      ...(rec.payload.supersedes ? { superseded_commitment: rec.payload.supersedes } : {}),
    };
    const defects = [...new Set(record.events.flatMap((e) =>
      Object.entries(e.payload.execution || {}).map(([k, v]) => `${k}: ${v}`)))];
    if (defects.length) entry.disclosures = defects;
  }
  return { entry, problems: problems.map((p) => `${id || file}:${p}`) };
}

export function buildRegistry() {
  const built = SOURCES.map(buildEntry);
  const problems = built.flatMap((b) => b.problems);
  const entries = built.map((b) => b.entry);
  const by = (key, vals) => Object.fromEntries(vals.map((v) => [v, entries.filter((e) => e[key] === v).length]));
  const reg = {
    registry_version: registry.REGISTRY_VERSION,
    name: 'arena-verified-skill-registry',
    prereg: 'docs/arena-skill-registry-prereg-2026-12-30.md',
    phase0_sha256: PHASE0,
    generated_from: 'existing capability ledger records only; no new scoring',
    verified_means: 'record file hashes, mechanism hashes, and ledger entry-hash chains recomputed at build time — integrity, not secrecy, not general intelligence, not promotion',
    ceiling: '46 pilot entries: author-generated templates, bounded families, not promotion-tier, not public claims. 7 promotion entries (promo1-promo6 + promo-ultimate): Terry-held seed custody claims for bounded families, retention pending, promotion none. This registry adds no claim any record lacks.',
    public_claim: false,
    promotion: 'none',
    live_write: false,
    summary: { total: entries.length, by_tier: by('evidence_tier', registry.TIERS),
      by_kind: by('kind', registry.KINDS) },
    excluded: EXCLUDED,
    entries,
  };
  reg.registry_hash = registry.registryHash(reg);
  const v = registry.validateRegistry(reg);
  return { reg, problems: [...problems, ...v.problems] };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const { reg, problems } = buildRegistry();
  if (problems.length) {
    console.error('REGISTRY BUILD REJECTED (fail closed, nothing written):');
    problems.forEach((p) => console.error(' -', p));
    process.exit(1);
  }
  const text = JSON.stringify(reg, null, 1) + '\n';
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (current !== text) { console.error('CHECK FAIL: committed registry differs from rebuild'); process.exit(1); }
    console.log(`arena-skill-registry check: OK (${reg.summary.total} entries, hash ${reg.registry_hash.slice(0, 12)})`);
  } else {
    fs.writeFileSync(OUT, text);
    console.log(JSON.stringify({ total: reg.summary.total, by_tier: reg.summary.by_tier,
      by_kind: reg.summary.by_kind, registry_hash: reg.registry_hash }, null, 1));
  }
}
