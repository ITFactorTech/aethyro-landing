// Aethyro Arena — Organic capability engine: deficit detector (draft).
// Prereg: docs/prereg-2026-12-31-arena-promo5-disjunctive-routed-bundle.md
// Input: hash-only organic ledger (arena-organic-activation.js). Output:
// deficit clusters + next-step proposals for human review. Never trains,
// tunes, or promotes; submitted sets burned; counts toward no n;
// organic_new is read from the ledger, never incremented here.
// live_write=false, no network.
(function (root) {
  'use strict';
  var CLUSTER_CANDIDATE_MIN = 3;   // deficit candidate cluster
  var QUEST_ELIGIBLE_MIN = 10;     // quest-eligible, human review (Phase 6 bar)
  function detectDeficits(ledger) {
    if (!ledger || ledger.kind !== 'arena_organic_ledger' || !Array.isArray(ledger.entries)) {
      return { ok: false, reason: 'ledger_invalid_fail_closed', clusters: [],
        organic_new: 0, live_write: false };
    }
    var active = ledger.entries.filter(function (e) {
      return e.status === 'processed' && e.deficit_candidate_only === true;
    });
    var byKey = {};
    active.forEach(function (e) {
      var key = (e.checker_kind || 'unknown_kind') + '|' + (e.shape_hash || 'unknown_shape');
      if (!byKey[key]) byKey[key] = { key: key, checker_kind: e.checker_kind || null,
        shape_hash: e.shape_hash || null, count: 0, seqs: [],
        commitment_hashes: [] };
      byKey[key].count++; byKey[key].seqs.push(e.seq);
      byKey[key].commitment_hashes.push(e.commitment_hash);
    });
    var clusters = Object.keys(byKey).map(function (k) { return byKey[k]; })
      .sort(function (a, b) { return b.count - a.count; })
      .map(function (c) {
        c.tier = c.count >= QUEST_ELIGIBLE_MIN ? 'quest_eligible_human_review'
          : c.count >= CLUSTER_CANDIDATE_MIN ? 'deficit_candidate_cluster'
          : 'below_cluster_min_watch';
        c.next_step = c.tier === 'quest_eligible_human_review'
          ? 'human review: preregister a fresh candidate family; submitted set stays burned'
          : c.tier === 'deficit_candidate_cluster'
          ? 'diagnose: competing candidate designs on fresh authored tasks, never on submissions'
          : 'watch: collect more real organic problems; no action, no tuning';
        c.training_eligible = false; c.promotion_eligible = false;
        c.counts_toward_n = false;
        return c;
      });
    return { ok: true, organic_new: ledger.organic_new || 0,
      deficit_candidates: active.length, clusters: clusters,
      quest_eligible: clusters.filter(function (c) {
        return c.tier === 'quest_eligible_human_review'; }).length,
      ceiling: 'Diagnostic only: no capability/promotion claim, no direct learning.',
      live_write: false };
  }
  var api = { detectDeficits: detectDeficits,
    CLUSTER_CANDIDATE_MIN: CLUSTER_CANDIDATE_MIN,
    QUEST_ELIGIBLE_MIN: QUEST_ELIGIBLE_MIN, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCapabilityEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
