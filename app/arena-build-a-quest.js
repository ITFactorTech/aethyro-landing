// Aethyro Arena — Build-a-Quest (local draft, Phase3 arm, no live write).
// Prereg: prereg-2026-12-30-arena-build-a-quest.md
// Quests are untrusted author-shaped input: quarantine only, deficit
// candidates only. No direct learning from quests or outcomes; author
// exposure burns every quest for promotion; agent-authored quests are
// synthetic and never organic evidence; an agent may not author a quest
// for itself as solver (solo overlap). Deterministic arena-core checker
// decides per task (ANSWER/REJECT/ABSTAIN, counts never blended); the
// held-back solution key is a convenience, never ground truth. Screening
// reuses arena-organic-intake fail-closed: suspect quests are rejected
// and the raw form is never stored or echoed. No public surface, no
// rewards/leaderboard, no network, live_write=false.
(function (root) {
  'use strict';
  var SCHEMA_VERSION = 1;
  var LIMITS = { claim: 500, solution_key: 100, scope_bounds: 200,
    minTasks: 1, maxTasks: 20, perAuthorCap: 3,
    clusterMinDistinctAuthors: 3 };

  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ':' + canonical(v[k]);
    }).join(',') + '}';
  }
  function sha256(str) {
    try {
      var c = (typeof require !== 'undefined') && require('crypto');
      if (c) return c.createHash('sha256').update(str, 'utf8').digest('hex');
    } catch (e) { /* fail-closed below */ }
    return null;
  }
  function dep(name, globalName) {
    if (typeof require !== 'undefined') {
      try { return require(name); } catch (e) { /* fall through */ }
    }
    return root[globalName] || null;
  }
  function intake() { return dep('./arena-organic-intake.js', 'ArenaOrganicIntake'); }
  function core() { return dep('./arena-core.js', 'ArenaCore'); }

  function validId(id) {
    return typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id);
  }
  // Commitment over the quest as received (before any storage decision).
  function commitment(quest) {
    var hex = sha256(canonical(quest));
    return hex ? { alg: 'sha256', hex: hex } : null;
  }

  var ALLOWED_FIELDS = ['family', 'scope_bounds', 'author', 'solver_id',
    'difficulty_self_rating', 'tasks', 'consent', 'submitted_at'];
  var ALLOWED_AUTHOR = ['tier', 'author_id'];
  var ALLOWED_TASK = ['claim', 'solution_key'];

  function validateQuest(q) {
    var reasons = [];
    if (!q || typeof q !== 'object' || Array.isArray(q)) return ['not_an_object'];
    Object.keys(q).forEach(function (k) {
      if (ALLOWED_FIELDS.indexOf(k) < 0) reasons.push('unknown_field:' + k);
    });
    if (typeof q.family !== 'string' || !/^[a-z][a-z0-9_-]{0,39}$/.test(q.family))
      reasons.push('bad:family');
    if (q.scope_bounds != null &&
        (typeof q.scope_bounds !== 'string' || q.scope_bounds.length > LIMITS.scope_bounds))
      reasons.push('bad:scope_bounds');
    if (!q.author || typeof q.author !== 'object' || Array.isArray(q.author)) {
      reasons.push('bad:author');
    } else {
      Object.keys(q.author).forEach(function (k) {
        if (ALLOWED_AUTHOR.indexOf(k) < 0) reasons.push('unknown_author_field:' + k);
      });
      if (q.author.tier !== 'human' && q.author.tier !== 'agent')
        reasons.push('bad:author_tier');
      if (!validId(q.author.author_id)) reasons.push('bad:author_id');
    }
    if (q.solver_id != null && !validId(q.solver_id)) reasons.push('bad:solver_id');
    // Solo overlap: an agent never authors the evaluation for its own claim.
    if (q.author && q.author.tier === 'agent' && q.solver_id != null &&
        q.solver_id === q.author.author_id)
      reasons.push('solo_overlap_agent_author_solver');
    if (q.difficulty_self_rating != null &&
        (!Number.isInteger(q.difficulty_self_rating) ||
         q.difficulty_self_rating < 1 || q.difficulty_self_rating > 5))
      reasons.push('bad:difficulty_self_rating');
    if (!Array.isArray(q.tasks) || q.tasks.length < LIMITS.minTasks ||
        q.tasks.length > LIMITS.maxTasks) {
      reasons.push('bad:tasks');
    } else {
      q.tasks.forEach(function (t, i) {
        if (!t || typeof t !== 'object' || Array.isArray(t)) {
          reasons.push('bad:task_' + i); return;
        }
        Object.keys(t).forEach(function (k) {
          if (ALLOWED_TASK.indexOf(k) < 0) reasons.push('unknown_task_field:' + i + ':' + k);
        });
        if (typeof t.claim !== 'string' || !t.claim.trim() ||
            t.claim.length > LIMITS.claim) reasons.push('bad:claim_' + i);
        if (t.solution_key != null &&
            (typeof t.solution_key !== 'string' ||
             t.solution_key.length > LIMITS.solution_key))
          reasons.push('bad:solution_key_' + i);
      });
    }
    if (!q.consent || q.consent.research_quarantine !== true)
      reasons.push('consent_missing');
    if (q.consent && q.consent.public_display === true)
      reasons.push('public_display_not_available');
    if (q.submitted_at != null &&
        (typeof q.submitted_at !== 'string' || isNaN(Date.parse(q.submitted_at))))
      reasons.push('bad:submitted_at');
    return reasons;
  }

  // Fail-closed screening of every text field; raw quest never echoed back.
  function screenQuest(q) {
    var I = intake();
    if (!I || typeof I.screen !== 'function')
      return ['screener_unavailable_fail_closed'];
    var reasons = [];
    function check(label, text) {
      if (text != null) I.screen(text).reasons.forEach(function (r) {
        reasons.push(label + ':' + r);
      });
    }
    check('scope_bounds', q.scope_bounds);
    (q.tasks || []).forEach(function (t, i) {
      if (t && typeof t === 'object') {
        check('claim_' + i, t.claim);
        check('solution_key_' + i, t.solution_key);
      }
    });
    return reasons;
  }

  // Deterministic checker decides; solution key only compared, never obeyed.
  function scoreTasks(tasks) {
    var C = core();
    var counts = { ANSWER: 0, REJECT: 0, ABSTAIN: 0, total: tasks.length };
    var scored = tasks.map(function (t) {
      var verdict = 'ABSTAIN', kind = null, computed = null;
      if (C && typeof C.check === 'function') {
        var r = C.check(t.claim);
        verdict = r.verdict; kind = r.kind; computed = r.computed;
      } // checker unavailable => ABSTAIN, never a guess
      counts[verdict]++;
      var keyPresent = t.solution_key != null;
      var keyNum = keyPresent ? Number(String(t.solution_key).replace(/,/g, '')) : null;
      var keyAgrees = null;
      if (keyPresent && computed != null && isFinite(keyNum))
        keyAgrees = Math.abs(keyNum - computed) <=
          Math.max(1e-9, Math.abs(computed) * 1e-9);
      return { claim: t.claim.trim(), verdict: verdict, kind: kind,
        computed: computed, solution_key_present: keyPresent,
        solution_key_agrees_with_recompute: keyAgrees };
    });
    return { counts: counts, tasks: scored };
  }

  function createQuestStore(opts) {
    opts = opts || {};
    var perAuthorCap = opts.perAuthorCap || LIMITS.perAuthorCap;
    var records = [];   // append-only; tombstone is the sole mutation
    var signals = [];   // text-free dup signals {family, author_hash, tier, abstains}
    var audit = [];     // hash/code-only receipts, incl. rejections
    var seq = 0;

    function logAudit(kind, detail) {
      audit.push(Object.assign({ seq: audit.length + 1, kind: kind,
        live_write: false }, detail || {}));
    }
    function reject(reasons, commit) {
      logAudit('rejected', { reasons: reasons,
        commitment_hash: commit && commit.hex });
      return { status: 'rejected', reasons: reasons, commitment: commit,
        stored: false, promotion_eligible: false,
        burned_for_promotion: true, live_write: false };
    }

    function submit(quest) {
      var commit = null;
      try { commit = commitment(quest); } catch (e) { commit = null; }
      if (!commit) return reject(['commitment_error_fail_closed'], null);
      var reasons = validateQuest(quest);
      if (reasons.length) return reject(reasons, commit);
      reasons = screenQuest(quest);
      if (reasons.length) return reject(reasons, commit);

      var I = intake();
      var synthetic = quest.author.tier === 'agent';
      var authorHash = sha256('author:' + quest.author.tier + ':' +
        quest.author.author_id);
      var scored = scoreTasks(quest.tasks);
      var shapeHash = sha256('quest-shape:' + quest.tasks.map(function (t) {
        return I.shapeOf(t.claim);
      }).join(' | '));
      var active = records.filter(function (r) { return r.status === 'quarantined'; });

      for (var i = 0; i < active.length; i++) {
        var r = active[i];
        var dup = r.commitment_hash === commit.hex ? 'exact'
          : r.shape_hash === shapeHash ? 'shape' : null;
        if (dup) {
          // Cross-author duplicate = cluster signal (hashes only, no text);
          // same-author flood adds nothing, so one author cannot cluster.
          if (authorHash !== r.author_hash && scored.counts.ABSTAIN > 0 &&
              !signals.some(function (g) {
                return g.family === quest.family && g.author_hash === authorHash;
              }))
            signals.push({ family: quest.family, author_hash: authorHash,
              author_tier: quest.author.tier, abstains: scored.counts.ABSTAIN });
          logAudit('duplicate', { duplicate_of: r.record_id, kind_of_dup: dup,
            commitment_hash: commit.hex });
          return { status: 'duplicate', duplicate_of: r.record_id,
            kind_of_dup: dup, commitment: commit, stored: false,
            synthetic: synthetic, promotion_eligible: false,
            burned_for_promotion: true, live_write: false };
        }
      }
      if (active.filter(function (x) { return x.author_hash === authorHash; })
          .length >= perAuthorCap)
        return reject(['per_author_cap'], commit);

      seq++;
      var prev = records.length ? records[records.length - 1].entry_hash : 'GENESIS';
      var rec = {
        record_id: 'quest_' + seq, schema_version: SCHEMA_VERSION,
        status: 'quarantined', family: quest.family,
        scope_bounds: quest.scope_bounds ? quest.scope_bounds.trim() : null,
        author_tier: quest.author.tier, author_hash: authorHash,
        synthetic: synthetic, organic_evidence: false,
        difficulty_self_rating: quest.difficulty_self_rating != null
          ? quest.difficulty_self_rating : null,
        difficulty_is_engagement_only: true,
        commitment_hash: commit.hex, hash_alg: commit.alg,
        shape_hash: shapeHash,
        tasks: scored.tasks.map(function (t, j) {
          return Object.assign({}, t, {
            solution_key: quest.tasks[j].solution_key != null
              ? quest.tasks[j].solution_key.trim() : null });
        }),
        counts: scored.counts,
        consent_scope: 'research_quarantine_only',
        submitted_at: quest.submitted_at || null, received_seq: seq,
        deficit_candidate_only: true, training_eligible: false,
        evaluation_eligible: false, promotion_eligible: false,
        burned_for_promotion: true, counts_toward_n: false,
        live_write: false, prev_hash: prev
      };
      rec.entry_hash = sha256(canonical(rec));
      records.push(rec);
      logAudit('accepted', { record_id: rec.record_id,
        commitment_hash: commit.hex, synthetic: synthetic });
      return { status: 'quarantined', record_id: rec.record_id,
        commitment: commit, stored: true, synthetic: synthetic,
        organic_evidence: false, counts: Object.assign({}, scored.counts),
        tasks: scored.tasks.map(function (t) {
          return { verdict: t.verdict, kind: t.kind, computed: t.computed,
            solution_key_present: t.solution_key_present,
            solution_key_agrees_with_recompute:
              t.solution_key_agrees_with_recompute };
        }),
        promotion_eligible: false, burned_for_promotion: true,
        counts_toward_n: false, live_write: false };
    }

    // Deletion right: task text + keys removed, hash-only tombstone remains.
    function tombstone(recordId) {
      var rec = records.filter(function (r) { return r.record_id === recordId; })[0];
      if (!rec || rec.status !== 'quarantined')
        return { ok: false, reason: 'not_found_or_already_tombstoned', live_write: false };
      rec.tasks = null; rec.scope_bounds = null; rec.status = 'tombstoned';
      logAudit('tombstoned', { record_id: recordId,
        commitment_hash: rec.commitment_hash });
      return { ok: true, record_id: recordId, live_write: false };
    }

    // Review sees claims + verdicts, never author identity or solution keys.
    function listForReview() {
      logAudit('list_for_review', {});
      return records.filter(function (r) { return r.status === 'quarantined'; })
        .map(function (r) {
          return { record_id: r.record_id, family: r.family,
            author_tier: r.author_tier, synthetic: r.synthetic,
            organic_evidence: false,
            counts: Object.assign({}, r.counts),
            tasks: r.tasks.map(function (t) {
              return { claim: t.claim, verdict: t.verdict, kind: t.kind,
                solution_key_present: t.solution_key_present,
                solution_key_agrees_with_recompute:
                  t.solution_key_agrees_with_recompute };
            }),
            commitment_hash: r.commitment_hash,
            deficit_candidate_only: true, promotion_eligible: false,
            burned_for_promotion: true, live_write: false };
        });
    }

    // ABSTAIN cluster by family across distinct authors: signal only,
    // synthetic/organic authorship reported separately, never auto-build.
    function deficitCandidates(minDistinctAuthors) {
      var min = minDistinctAuthors || LIMITS.clusterMinDistinctAuthors;
      logAudit('deficit_candidates', { min_distinct_authors: min });
      var byFamily = {};
      function bucket(family) {
        return byFamily[family] || (byFamily[family] =
          { family: family, authors: {}, abstain_tasks: 0, quest_count: 0 });
      }
      records.filter(function (r) { return r.status === 'quarantined' &&
          r.counts.ABSTAIN > 0; }).forEach(function (r) {
        var b = bucket(r.family);
        b.authors[r.author_hash] = r.author_tier;
        b.abstain_tasks += r.counts.ABSTAIN; b.quest_count++;
      });
      signals.forEach(function (g) {
        var b = bucket(g.family);
        if (!b.authors[g.author_hash]) {
          b.authors[g.author_hash] = g.author_tier;
          b.abstain_tasks += g.abstains;
        }
      });
      return Object.keys(byFamily).map(function (k) { return byFamily[k]; })
        .filter(function (b) { return Object.keys(b.authors).length >= min; })
        .map(function (b) {
          var tiers = Object.keys(b.authors).map(function (h) { return b.authors[h]; });
          var agentAuthors = tiers.filter(function (t) { return t === 'agent'; }).length;
          return { family: b.family, quest_count: b.quest_count,
            abstain_tasks: b.abstain_tasks,
            distinct_authors: tiers.length,
            agent_authors: agentAuthors,
            human_authors: tiers.length - agentAuthors,
            synthetic_only: agentAuthors === tiers.length,
            status: 'deficit_candidate_only', requires_human_review: true,
            auto_build: false, establishes_baseline_lacked: false,
            counts_toward_n: false, promotion_eligible: false,
            burned_for_promotion: true, live_write: false };
        });
    }

    function verifyChain() {
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        var prev = i ? records[i - 1].entry_hash : 'GENESIS';
        if (r.prev_hash !== prev) return { ok: false, at: i, reason: 'prev_hash_mismatch' };
        if (r.status === 'quarantined') {
          var body = Object.assign({}, r); delete body.entry_hash;
          if (sha256(canonical(body)) !== r.entry_hash)
            return { ok: false, at: i, reason: 'entry_hash_mismatch' };
        } // tombstoned: text gone by design; commitment_hash is the receipt
      }
      return { ok: true, count: records.length, live_write: false };
    }

    return { submit: submit, tombstone: tombstone,
      listForReview: listForReview, deficitCandidates: deficitCandidates,
      verifyChain: verifyChain,
      auditLog: function () { return audit.slice(); },
      size: function () {
        return records.filter(function (r) { return r.status === 'quarantined'; }).length;
      },
      _recordsForTest: function () { return records; },
      live_write: false };
  }

  // Author exposure burns every quest for promotion — unconditionally.
  // Agent-authored quests are additionally synthetic, never organic.
  function promotionEligibility(quest) {
    var synthetic = !!(quest && quest.author && quest.author.tier === 'agent');
    return { eligible: false,
      reason: 'author_exposure_burns_quest_for_promotion',
      synthetic: synthetic, organic_evidence: false, live_write: false };
  }
  function exportForTraining() { throw new Error('no_direct_learning_from_quests'); }
  function exportForEvaluation() { throw new Error('quests_never_enter_evaluation_sets'); }
  function exportForPromotion() { throw new Error('author_exposure_burns_quest_for_promotion'); }

  var api = { SCHEMA_VERSION: SCHEMA_VERSION, LIMITS: LIMITS,
    validateQuest: validateQuest, screenQuest: screenQuest,
    commitment: commitment, scoreTasks: scoreTasks,
    createQuestStore: createQuestStore,
    promotionEligibility: promotionEligibility,
    exportForTraining: exportForTraining, exportForEvaluation: exportForEvaluation,
    exportForPromotion: exportForPromotion, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaBuildAQuest = api;
})(typeof window !== 'undefined' ? window : globalThis);
