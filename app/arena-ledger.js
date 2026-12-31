// Aethyro Arena Phase 1 core — Capability Ledger (local draft, no live write).
// Implements frozen Phase 0 §§17-21: append-only events, transition
// validator (fail-closed), deterministic projection, multidimensional
// T_cap, budget accounting. No capability is claimed by this code.
(function (root) {
  'use strict';
  var SCHEMA_VERSION = 1, VALIDATOR_VERSION = 1, PROJECTION_VERSION = 1;

  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ':' + canonical(v[k]);
    }).join(',') + '}';
  }
  function hash(str) {
    try { // Node: real SHA-256
      var c = (typeof require !== 'undefined') && require('crypto');
      if (c) return { alg: 'sha256', hex: c.createHash('sha256').update(str, 'utf8').digest('hex') };
    } catch (e) { /* fall through */ }
    var h = 2166136261; // browser fallback, labelled honestly
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return { alg: 'fnv1a32-fallback', hex: ('0000000' + (h >>> 0).toString(16)).slice(-8) };
  }

  // Wilson 95% CI for a proportion.
  function wilson(k, n) {
    if (!n) return { estimate: 0, ciLow: 0, ciHigh: 1 };
    var z = 1.959964, p = k / n, d = 1 + z * z / n;
    var c = (p + z * z / (2 * n)) / d;
    var m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
    return { estimate: p, ciLow: Math.max(0, c - m), ciHigh: Math.min(1, c + m) };
  }
  // Metrics from counts; abstain-all => completion/correctPass 0 (floors fail).
  function metrics(c) {
    var n = c.n || 0;
    return {
      fully_completed: wilson(c.fully_completed || 0, n),
      correct_pass: wilson(c.correct_pass || 0, n),
      completion: wilson(c.completed || 0, n),
      wrong_pass: wilson(c.wrong_pass || 0, n),
      abstention: wilson(c.abstained || 0, n),
      coverage: wilson(n - (c.abstained || 0), n)
    };
  }
  // T_cap: [{name,kind:'floor'|'ceiling',threshold}] vs metrics map.
  function componentState(comp, m) {
    if (!m) return 'inconclusive';
    if (comp.kind === 'floor') {
      if (m.ciLow >= comp.threshold) return 'possessed';
      if (m.ciHigh < comp.threshold) return 'clearly_failed';
    } else {
      if (m.ciHigh <= comp.threshold) return 'possessed';
      if (m.ciLow > comp.threshold) return 'clearly_failed';
    }
    return 'inconclusive';
  }
  function determine(tcap, mets) {
    var parts = tcap.map(function (c) {
      return { name: c.name, kind: c.kind, threshold: c.threshold, state: componentState(c, mets[c.name]) };
    });
    var allPass = parts.every(function (p) { return p.state === 'possessed'; });
    var anyFail = parts.some(function (p) { return p.state === 'clearly_failed'; });
    return { parts: parts, allPass: allPass, anyFail: anyFail,
      baseline: allPass ? 'baseline_possessed' : anyFail ? 'baseline_lacked' : 'inconclusive',
      candidate: allPass ? 'candidate_acquired' : anyFail ? 'candidate_not_acquired' : 'inconclusive' };
  }

  // Budget: separate non-fungible units; any ceiling exceeded stops.
  var BUDGET_UNITS = ['unique_tasks','task_executions','repeated_runs','checker_executions',
    'agent_model_executions','human_hours','set_production_audit_hours','calendar_days','spend_usd'];
  function budgetCheck(ceilings, actuals) {
    var exceeded = [], unknown = [];
    Object.keys(actuals || {}).forEach(function (u) {
      if (BUDGET_UNITS.indexOf(u) < 0) unknown.push(u);
      else if (ceilings && ceilings[u] != null && actuals[u] > ceilings[u]) exceeded.push(u);
    });
    return { ok: exceeded.length === 0 && unknown.length === 0, exceeded: exceeded, unknown: unknown };
  }

  var EVENTS = ['CAPABILITY_CANDIDATE_RECORDED','BASELINE_EVALUATED',
    'BASELINE_DETERMINATION_INCONCLUSIVE','CANDIDATE_EVALUATED',
    'CAPABILITY_OUTCOME_ASSIGNED','PROMOTION_APPROVED','SHADOW_STARTED',
    'CANARY_STARTED','LIVE_PROMOTION_APPROVED','RETENTION_CHECKPOINT_PASSED',
    'RETENTION_CHECKPOINT_FAILED','RETENTION_CHECKPOINT_UNVERIFIED',
    'REGRESSION_DETECTED','ROLLBACK_EXECUTED'];

  function emptyState(id) {
    return { capability_id: id, recorded: false, baseline_determination: null,
      candidate_determination: null, capability_outcome: null,
      retention_status: 'not_applicable', promotion_state: 'none',
      terry_approval_refs: [], retention_origin: null, rolled_back: false,
      events_applied: 0, projection_version: PROJECTION_VERSION };
  }
  // Transition validator: returns reason string if illegal, else null.
  function validate(state, ev) {
    var p = ev.payload || {};
    if (EVENTS.indexOf(ev.type) < 0) return 'unknown_event_type';
    if (ev.type === 'CAPABILITY_CANDIDATE_RECORDED') {
      if (state.recorded) return 'already_recorded';
      if (!p.family || !p.threshold_ref || !p.mechanism) return 'missing_family_threshold_or_mechanism';
      return null;
    }
    if (!state.recorded) return 'not_recorded';
    switch (ev.type) {
      case 'BASELINE_EVALUATED':
        if (!p.determination) return 'missing_determination'; return null;
      case 'BASELINE_DETERMINATION_INCONCLUSIVE':
        return state.baseline_determination === 'inconclusive' ? null : 'baseline_not_inconclusive';
      case 'CANDIDATE_EVALUATED':
        if (!state.baseline_determination) return 'no_baseline';
        if (!p.determination) return 'missing_determination'; return null;
      case 'CAPABILITY_OUTCOME_ASSIGNED':
        if (!state.candidate_determination) return 'no_candidate_evaluation';
        if (['improvement','acquisition','extension','no_gain'].indexOf(p.outcome) < 0) return 'bad_outcome';
        if (p.outcome === 'acquisition' &&
            !(state.baseline_determination === 'baseline_lacked' &&
              state.candidate_determination === 'candidate_acquired'))
          return 'acquisition_without_baseline_lacked_and_threshold_crossing';
        return null;
      case 'PROMOTION_APPROVED':
        if (!state.capability_outcome || state.capability_outcome === 'no_gain') return 'no_promotable_outcome';
        if (!p.terry_approval_ref) return 'missing_terry_approval_ref'; return null;
      case 'SHADOW_STARTED':
        return state.promotion_state === 'approved' ? null : 'shadow_without_promotion_approval';
      case 'CANARY_STARTED':
        return state.promotion_state === 'shadow' ? null : 'canary_without_promotion_path';
      case 'LIVE_PROMOTION_APPROVED':
        if (state.promotion_state !== 'canary') return 'live_without_canary';
        if (!p.terry_approval_ref) return 'missing_terry_approval_ref'; return null;
      case 'RETENTION_CHECKPOINT_PASSED': case 'RETENTION_CHECKPOINT_FAILED':
        if (state.promotion_state !== 'live') return 'retention_without_live_promotion';
        if (!p.horizon || p.fresh_set !== true || p.evaluation_valid !== true)
          return 'retention_without_valid_fresh_evaluation'; return null;
      case 'RETENTION_CHECKPOINT_UNVERIFIED':
        if (state.promotion_state !== 'live') return 'retention_without_live_promotion';
        if (!p.horizon) return 'missing_horizon'; return null;
      case 'REGRESSION_DETECTED':
        return ['shadow','canary','live'].indexOf(state.promotion_state) >= 0 ? null : 'regression_without_promotion';
      case 'ROLLBACK_EXECUTED':
        if (!p.target || !p.evidence_ref) return 'rollback_without_target_or_evidence';
        return state.promotion_state !== 'none' ? null : 'rollback_without_promotion';
    }
    return 'unhandled';
  }
  function apply(state, ev) {
    var p = ev.payload || {}, s = JSON.parse(JSON.stringify(state));
    s.events_applied++;
    switch (ev.type) {
      case 'CAPABILITY_CANDIDATE_RECORDED': s.recorded = true; s.family = p.family;
        s.threshold_ref = p.threshold_ref; s.mechanism = p.mechanism; break;
      case 'BASELINE_EVALUATED': s.baseline_determination = p.determination; break;
      case 'CANDIDATE_EVALUATED': s.candidate_determination = p.determination; break;
      case 'CAPABILITY_OUTCOME_ASSIGNED': s.capability_outcome = p.outcome;
        if (p.outcome !== 'no_gain') s.retention_status = 'pending'; break;
      case 'PROMOTION_APPROVED': s.promotion_state = 'approved';
        s.terry_approval_refs.push(p.terry_approval_ref); break;
      case 'SHADOW_STARTED': s.promotion_state = 'shadow'; break;
      case 'CANARY_STARTED': s.promotion_state = 'canary'; break;
      case 'LIVE_PROMOTION_APPROVED': s.promotion_state = 'live';
        s.retention_origin = p.timestamp || ev.timestamp || null;
        s.terry_approval_refs.push(p.terry_approval_ref); break;
      case 'RETENTION_CHECKPOINT_PASSED': s.retention_status = 'retained_' + p.horizon; break;
      case 'RETENTION_CHECKPOINT_FAILED': s.retention_status = 'regressed'; break;
      case 'RETENTION_CHECKPOINT_UNVERIFIED': s.retention_status = 'retention_unverified'; break;
      case 'REGRESSION_DETECTED': s.retention_status = 'regressed'; break;
      case 'ROLLBACK_EXECUTED': s.rolled_back = true; s.promotion_state = 'rolled_back'; break;
    }
    return s;
  }
  function project(events, id) {
    var s = emptyState(id);
    events.forEach(function (ev) { if (ev.capability_id === id) s = apply(s, ev); });
    return s;
  }
  function createLedger() {
    var events = [], audit = [];
    return {
      events: events, audit: audit,
      append: function (ev) {
        var state = project(events, ev.capability_id);
        var reason = validate(state, ev);
        var prev = events.length ? events[events.length - 1].entry_hash : 'GENESIS';
        var body = { schema_version: SCHEMA_VERSION, validator_version: VALIDATOR_VERSION,
          type: ev.type, capability_id: ev.capability_id, payload: ev.payload || {},
          timestamp: ev.timestamp || null, prev_hash: prev };
        var h = hash(canonical(body));
        if (reason) { // invalid: audit-streamed, projection unchanged
          audit.push({ rejected: true, reason: reason, attempted: body,
            payload_hash: h.hex, hash_alg: h.alg, validator_version: VALIDATOR_VERSION });
          return { ok: false, reason: reason };
        }
        body.entry_hash = h.hex; body.hash_alg = h.alg;
        events.push(body);
        return { ok: true, entry: body, state: project(events, ev.capability_id) };
      },
      state: function (id) { return project(events, id); },
      verifyChain: function () {
        for (var i = 0; i < events.length; i++) {
          var e = events[i], prev = i ? events[i - 1].entry_hash : 'GENESIS';
          if (e.prev_hash !== prev) return { ok: false, at: i, reason: 'prev_hash_mismatch' };
          var body = { schema_version: e.schema_version, validator_version: e.validator_version,
            type: e.type, capability_id: e.capability_id, payload: e.payload,
            timestamp: e.timestamp, prev_hash: e.prev_hash };
          if (hash(canonical(body)).hex !== e.entry_hash) return { ok: false, at: i, reason: 'entry_hash_mismatch' };
        }
        return { ok: true, count: events.length };
      }
    };
  }
  var api = { canonical: canonical, hash: hash, wilson: wilson, metrics: metrics,
    determine: determine, budgetCheck: budgetCheck, BUDGET_UNITS: BUDGET_UNITS,
    EVENTS: EVENTS, validate: validate, project: project, createLedger: createLedger,
    SCHEMA_VERSION: SCHEMA_VERSION, VALIDATOR_VERSION: VALIDATOR_VERSION,
    PROJECTION_VERSION: PROJECTION_VERSION, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaLedger = api;
})(typeof window !== 'undefined' ? window : globalThis);
