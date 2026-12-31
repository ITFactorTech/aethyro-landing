// Arena ledger audit — all records (Arm B).
// Prereg: prereg-2026-12-29-arena-cap28-formal-languages-ledger-audit.md Arm B.
// Replays every capability record through the live transition
// validator, reproduces hashes/projection, recomputes T_cap
// determinations from stored counts, checks mechanism file hashes.
// Deterministic output; audit adds no claim. live_write=false.
import { createRequire } from 'module';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const { TCAP } = await import('./arena-cap17.mjs');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PHASE0 = '38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b';
const SELF = 'arena-ledger-audit-record.json';

const files = fs.readdirSync(path.join(root, 'app'))
  .filter(f => /^arena-.*-record\.json$/.test(f) && f !== SELF).sort();
const capability = [], nonCapability = [];
for (const file of files) {
  const rec = JSON.parse(fs.readFileSync(path.join(root, 'app', file), 'utf8'));
  if (!Array.isArray(rec.events)) {
    nonCapability.push({ file, classification: 'non-capability record',
      has_events: false,
      has_outcome_claim: JSON.stringify(rec).includes('"capability_outcome"'),
      excluded_from_capability_gates: true });
    continue;
  }
  const failures = [];
  const ledger = L.createLedger();
  let replayOk = true;
  rec.events.forEach((ev, i) => {
    const r = ledger.append({ type: ev.type, capability_id: ev.capability_id,
      payload: ev.payload, timestamp: ev.timestamp });
    if (!r.ok) { replayOk = false; failures.push(`event ${i} ${ev.type} rejected on replay: ${r.reason}`); return; }
    if (r.entry.entry_hash !== ev.entry_hash) { replayOk = false; failures.push(`event ${i} entry_hash mismatch`); }
    if (r.entry.prev_hash !== ev.prev_hash) { replayOk = false; failures.push(`event ${i} prev_hash mismatch`); }
  });
  const chain = ledger.verifyChain();
  if (!chain.ok) failures.push(`chain verify failed at ${chain.at}: ${chain.reason}`);
  const state = ledger.state(rec.record);
  const projectionOk = L.canonical(state) === L.canonical(rec.state);
  if (!projectionOk) failures.push('projection != stored state');
  const auditStream = rec.audit || [];
  const negOk = rec.negative_control_rejected === true && auditStream.length === 1 &&
    auditStream[0].rejected === true &&
    ['missing_terry_approval_ref', 'no_promotable_outcome'].includes(auditStream[0].reason);
  if (!negOk) failures.push('negative control / audit stream mismatch');
  const outcomeOk = state.capability_outcome === 'acquisition' &&
    state.retention_status === 'pending' && state.promotion_state === 'none' &&
    state.baseline_determination === 'baseline_lacked' &&
    state.candidate_determination === 'candidate_acquired';
  if (!outcomeOk) failures.push('outcome/retention/promotion/determination mismatch');
  const tier = rec.events[0].payload.tier;
  if (tier !== 'pilot') failures.push(`tier != pilot (${tier})`);
  // Recompute determinations from stored counts.
  const recomputed = {};
  for (const ev of rec.events) {
    if (ev.type !== 'BASELINE_EVALUATED' && ev.type !== 'CANDIDATE_EVALUATED') continue;
    const p = ev.payload;
    const coherent = [p.fully_completed, p.correct_pass, p.wrong_pass, p.abstained]
      .every(v => Number.isInteger(v) && v >= 0 && v <= p.n);
    if (!coherent) failures.push(`${ev.type} counts incoherent`);
    const counts = { n: p.n, fully_completed: p.fully_completed, correct_pass: p.correct_pass,
      completed: p.n - p.abstained, wrong_pass: p.wrong_pass, abstained: p.abstained };
    const det = L.determine(TCAP, L.metrics(counts));
    const mine = ev.type === 'BASELINE_EVALUATED' ? det.baseline : det.candidate;
    recomputed[ev.type] = mine;
    if (mine !== p.determination)
      failures.push(`${ev.type} determination stored ${p.determination} recomputed ${mine}`);
  }
  // Mechanism integrity vs current file.
  const mech = rec.events[0].payload.mechanism || '';
  const mm = mech.match(/^(app\/[\w.-]+\.js)@sha256:([0-9a-f]{64})$/);
  let mechanismOk = false;
  if (mm && fs.existsSync(path.join(root, mm[1]))) {
    const hex = crypto.createHash('sha256')
      .update(fs.readFileSync(path.join(root, mm[1]))).digest('hex');
    mechanismOk = hex === mm[2];
    if (!mechanismOk) failures.push(`mechanism file hash drifted: ${mm[1]}`);
  } else failures.push(`mechanism unparseable/missing: ${mech}`);
  const phase0 = rec.events[0].payload.phase0_sha256;
  if (phase0 !== undefined && phase0 !== PHASE0) failures.push('phase0 hash mismatch');
  if (!rec.budget || rec.budget.ok !== true) failures.push('budget not ok');
  capability.push({ file, record: rec.record, events: rec.events.length,
    head: rec.events[rec.events.length - 1].entry_hash,
    replay_ok: replayOk, chain_ok: chain.ok, projection_ok: projectionOk,
    negative_control_ok: negOk, outcome_ok: outcomeOk, tier,
    determinations_recomputed: recomputed, mechanism_ok: mechanismOk,
    budget_ok: !!(rec.budget && rec.budget.ok),
    failures, pass: failures.length === 0 });
}
const allPass = capability.every(c => c.pass) &&
  nonCapability.every(c => !c.has_outcome_claim);
const out = {
  audit: 'arena ledger audit all records',
  prereg: 'prereg-2026-12-29-arena-cap28-formal-languages-ledger-audit#arm-b',
  date: '2026-12-29',
  input_exclusion: SELF + ' (own output, excluded from input set)',
  capability_records: capability.length,
  capability_pass: capability.filter(c => c.pass).length,
  non_capability_records: nonCapability.length,
  total_events_replayed: capability.reduce((a, c) => a + c.events, 0),
  gate: allPass ? 'PASS' : 'FAIL',
  ceiling: 'record integrity/consistency only; pilot tier unchanged; not promotion-tier evidence, no public claim',
  live_write: false,
  capability, non_capability: nonCapability,
};
console.log(JSON.stringify(out, null, 1));
if (!allPass) process.exitCode = 1;
