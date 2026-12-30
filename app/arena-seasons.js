// Aethyro Arena Seasons + Leaderboard — pure scoring/validator
// (local draft, live_write=false, NOT public, no promotion).
// Prereg: docs/arena-seasons-prereg-2026-12-30.md
//
// THE WALL: engagement (views, likes, votes, streaks, shares, follows,
// time-on-site, comments) is NEVER capability evidence and can never enter
// scoring. Scoring accepts an allowlist of checker-verified outcome events
// only; engagement lives in a separate ledger stamped
// capability_evidence:false, and the wall is enforced in both directions.
// Rank orders participation over verified receipts inside one season under
// frozen rules; it does not measure general capability, licenses no
// promotion, and is not comparable across seasons or tiers.
(function (root) {
  'use strict';
  var SEASONS_VERSION = 1;
  var CEILING = 'Leaderboard rank orders participation over checker-verified ' +
    'receipts inside one season under frozen rules. Rank is not capability ' +
    'evidence, does not measure general capability, licenses no promotion, ' +
    'and is not comparable across seasons or tiers. Engagement never counts.';
  var ENGAGEMENT_NOTE = 'Engagement is participation telemetry only. It is ' +
    'never capability evidence and never enters scoring, routing, training, ' +
    'or promotion.';
  var SCORING_TYPES = ['verified_pass', 'verified_fail', 'abstain'];
  var ENGAGEMENT_TYPES = ['view', 'like', 'vote', 'streak', 'share',
    'follow', 'time_on_site', 'comment'];
  var TIERS = ['pilot', 'promotion'];
  var VERDICT = { verified_pass: 'PASS', verified_fail: 'FAIL', abstain: 'ABSTAIN' };
  var EVENT_FIELDS = ['event_id', 'type', 'identity_id', 'capability_id',
    'instance_hash', 'receipt_hash', 'tier', 'difficulty', 'verdict',
    'received_at', 'claimed_at'];
  var HEX64 = /^[0-9a-f]{64}$/;
  var IDENTITY = /^id_[0-9a-f]{16,64}$/; // pseudonymous hash ids only, no PII
  var CAP_ID = /^[a-z0-9][a-z0-9_-]{1,63}$/;
  var DEFAULT_RULES = {
    weights: { easy: 1, medium: 3, hard: 9 },
    fail_penalty: 2,
    daily_cap: 20,
    max_skew_seconds: 300,
    diminishing: 'sqrt_same_capability_day',
    global_instance_decay: 0.5
  };
  var TRANSITIONS = { draft: ['open'], open: ['closed'], closed: ['frozen'], frozen: [] };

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
    } catch (e) { /* fall through */ }
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'fnv1a32-' + ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function round4(x) { return Math.round(x * 10000) / 10000; }
  function isIso(s) { return typeof s === 'string' && !isNaN(Date.parse(s)); }

  function rulesHash(rules) { return sha256(canonical(rules)); }

  function createSeason(opts) {
    opts = opts || {};
    if (!opts.season_id || !CAP_ID.test(opts.season_id)) throw new Error('season_id_invalid');
    if (!isIso(opts.starts_at) || !isIso(opts.ends_at) ||
        Date.parse(opts.ends_at) <= Date.parse(opts.starts_at)) throw new Error('season_window_invalid');
    var rules = JSON.parse(JSON.stringify(opts.rules || DEFAULT_RULES));
    return {
      seasons_version: SEASONS_VERSION,
      season_id: opts.season_id,
      status: 'draft',
      starts_at: opts.starts_at,
      ends_at: opts.ends_at,
      rules: rules,
      rules_hash: rulesHash(rules),
      synthetic: opts.synthetic === true,
      live_write: false,
      promotion_eligible: false,
      training_eligible: false,
      capability_evidence: false,
      ceiling: CEILING
    };
  }

  function transition(season, to, boards) {
    var allowed = TRANSITIONS[season.status] || [];
    if (allowed.indexOf(to) < 0) throw new Error('illegal_transition:' + season.status + '->' + to);
    if (rulesHash(season.rules) !== season.rules_hash) throw new Error('rules_tampered');
    var next = JSON.parse(JSON.stringify(season));
    next.status = to;
    if (to === 'frozen') {
      if (!boards || !boards.pilot || !boards.promotion) throw new Error('freeze_requires_both_tier_boards');
      next.frozen_board_hashes = { pilot: boards.pilot.board_hash, promotion: boards.promotion.board_hash };
    }
    return next;
  }

  // Validate one scoring event against season+tier. Returns reason or null.
  function eventProblem(season, tier, e) {
    if (!e || typeof e !== 'object') return 'event_missing';
    if (ENGAGEMENT_TYPES.indexOf(e.type) >= 0) return 'engagement_never_scores';
    if (SCORING_TYPES.indexOf(e.type) < 0) return 'type_not_allowlisted';
    var keys = Object.keys(e);
    for (var i = 0; i < keys.length; i++) {
      if (EVENT_FIELDS.indexOf(keys[i]) < 0) return 'field_not_allowlisted:' + keys[i];
    }
    if (!e.event_id || typeof e.event_id !== 'string') return 'event_id_missing';
    if (!IDENTITY.test(e.identity_id || '')) return 'identity_not_pseudonymous';
    if (!CAP_ID.test(e.capability_id || '')) return 'capability_id_invalid';
    if (!HEX64.test(e.instance_hash || '')) return 'instance_hash_malformed';
    if (!HEX64.test(e.receipt_hash || '')) return 'receipt_hash_malformed_no_receipt_no_points';
    if (TIERS.indexOf(e.tier) < 0) return 'tier_unknown';
    if (e.tier !== tier) return 'tier_mismatch_boards_never_merge';
    if (!(e.difficulty in season.rules.weights)) return 'difficulty_unknown';
    if (e.verdict !== VERDICT[e.type]) return 'verdict_type_mismatch';
    if (!isIso(e.received_at)) return 'received_at_invalid';
    var t = Date.parse(e.received_at);
    if (t < Date.parse(season.starts_at) || t > Date.parse(season.ends_at)) return 'outside_season_window';
    if (e.claimed_at !== undefined) {
      if (!isIso(e.claimed_at)) return 'claimed_at_invalid';
      if (Math.abs(Date.parse(e.claimed_at) - t) / 1000 > season.rules.max_skew_seconds) {
        return 'claimed_received_skew_backdating_suspect';
      }
    }
    return null;
  }

  // Intake gate: only an open season accepts new events.
  function acceptEvent(season, tier, e) {
    if (season.status !== 'open') return { accepted: false, reason: 'season_not_open:' + season.status };
    if (rulesHash(season.rules) !== season.rules_hash) return { accepted: false, reason: 'rules_tampered' };
    var p = eventProblem(season, tier, e);
    return p ? { accepted: false, reason: p } : { accepted: true, reason: null };
  }

  // Derive one tier's board from an event log. Deterministic and
  // insertion-order independent: events are sorted by (received_at, event_id)
  // before caps/diminishing/decay are applied.
  function scoreSeason(season, events, tier) {
    if (TIERS.indexOf(tier) < 0) throw new Error('tier_unknown');
    if (season.status === 'draft') throw new Error('season_not_open:draft');
    if (rulesHash(season.rules) !== season.rules_hash) throw new Error('rules_tampered');
    var rules = season.rules, rejected = [], seenIds = {}, seenInstance = {}, valid = [];
    (events || []).forEach(function (e) {
      var p = eventProblem(season, tier, e);
      if (p) { rejected.push({ event_id: (e && e.event_id) || null, reason: p }); return; }
      if (seenIds[e.event_id]) { rejected.push({ event_id: e.event_id, reason: 'replay_duplicate_event_id' }); return; }
      seenIds[e.event_id] = true;
      var ik = e.identity_id + '|' + e.instance_hash;
      if (seenInstance[ik]) { rejected.push({ event_id: e.event_id, reason: 'instance_farming_same_instance_once' }); return; }
      seenInstance[ik] = true;
      valid.push(e);
    });
    valid.sort(function (a, b) {
      return Date.parse(a.received_at) - Date.parse(b.received_at) ||
        (a.event_id < b.event_id ? -1 : 1);
    });
    var byId = {}, capDayCount = {}, dayPoints = {}, instanceSolvers = {};
    valid.forEach(function (e) {
      var s = byId[e.identity_id] || (byId[e.identity_id] = {
        identity_id: e.identity_id, raw: 0, passes: 0, fails: 0, abstains: 0,
        last_scored_at: null
      });
      var day = e.received_at.slice(0, 10);
      if (e.type === 'verified_pass') {
        var ck = e.identity_id + '|' + e.capability_id + '|' + day;
        capDayCount[ck] = (capDayCount[ck] || 0) + 1;
        var solvers = instanceSolvers[e.instance_hash] || (instanceSolvers[e.instance_hash] = {});
        var m = Object.keys(solvers).length; // distinct prior solvers
        solvers[e.identity_id] = true;
        var pts = rules.weights[e.difficulty] *
          (1 / Math.sqrt(capDayCount[ck])) *
          Math.pow(rules.global_instance_decay, m);
        var dk = e.identity_id + '|' + day;
        var room = Math.max(0, rules.daily_cap - (dayPoints[dk] || 0));
        pts = Math.min(pts, room);
        dayPoints[dk] = (dayPoints[dk] || 0) + pts;
        s.raw += pts; s.passes++;
      } else if (e.type === 'verified_fail') {
        s.raw -= rules.fail_penalty; s.fails++;
      } else { s.abstains++; } // abstain: 0 points, never raises rank
      s.last_scored_at = e.received_at;
    });
    var entries = Object.keys(byId).map(function (id) {
      var s = byId[id], total = s.passes + s.fails + s.abstains;
      return {
        identity_id: id,
        score: round4(Math.max(0, s.raw)),
        passes: s.passes, fails: s.fails, abstains: s.abstains,
        completion_rate: total ? round4((s.passes + s.fails) / total) : 0,
        last_scored_at: s.last_scored_at,
        live_write: false, promotion_eligible: false, training_eligible: false,
        capability_evidence: false
      };
    });
    entries.sort(function (a, b) {
      return b.score - a.score || a.fails - b.fails ||
        Date.parse(a.last_scored_at) - Date.parse(b.last_scored_at) ||
        (a.identity_id < b.identity_id ? -1 : 1);
    });
    entries.forEach(function (e, i) { e.rank = i + 1; });
    var board = {
      seasons_version: SEASONS_VERSION,
      season_id: season.season_id, tier: tier, status: season.status,
      rules_hash: season.rules_hash,
      synthetic: season.synthetic === true,
      engagement_included: false, capability_evidence: false,
      live_write: false, promotion_eligible: false, training_eligible: false,
      ceiling: CEILING, entries: entries
    };
    board.board_hash = sha256(canonical({
      season_id: board.season_id, tier: tier, rules_hash: board.rules_hash, entries: entries
    }));
    rejected.sort(function (a, b) { return String(a.event_id) < String(b.event_id) ? -1 : 1; });
    return { board: board, rejected: rejected };
  }

  function deepKeys(v, out) {
    if (!v || typeof v !== 'object') return out;
    Object.keys(v).forEach(function (k) { out.push(k); deepKeys(v[k], out); });
    return out;
  }

  function validateBoard(board) {
    var p = [];
    if (!board || typeof board !== 'object') return ['board_missing'];
    if (board.ceiling !== CEILING) p.push('ceiling_missing_or_altered');
    if (TIERS.indexOf(board.tier) < 0) p.push('tier_unknown_or_merged');
    if (board.engagement_included !== false) p.push('engagement_included_not_false');
    if (board.capability_evidence !== false) p.push('capability_evidence_not_false');
    if (board.live_write !== false || board.promotion_eligible !== false ||
        board.training_eligible !== false) p.push('authority_flags_not_false');
    if (!HEX64.test(board.rules_hash || '')) p.push('rules_hash_malformed');
    var keys = deepKeys(board, []);
    ENGAGEMENT_TYPES.forEach(function (t) {
      if (keys.indexOf(t) >= 0 || keys.indexOf(t + 's') >= 0) p.push('engagement_field_on_board:' + t);
    });
    var entries = board.entries || [], ids = {};
    entries.forEach(function (e, i) {
      if (e.rank !== i + 1) p.push('rank_not_sequential:' + e.identity_id);
      if (ids[e.identity_id]) p.push('duplicate_identity:' + e.identity_id);
      ids[e.identity_id] = true;
      if (!IDENTITY.test(e.identity_id || '')) p.push('identity_not_pseudonymous:' + e.identity_id);
      if (!(e.score >= 0)) p.push('score_negative:' + e.identity_id);
      if (e.capability_evidence !== false || e.promotion_eligible !== false) {
        p.push('entry_authority_flags_not_false:' + e.identity_id);
      }
      if (i > 0) {
        var prev = entries[i - 1];
        var ordered = prev.score > e.score ||
          (prev.score === e.score && (prev.fails < e.fails ||
            (prev.fails === e.fails &&
              (Date.parse(prev.last_scored_at) < Date.parse(e.last_scored_at) ||
                (prev.last_scored_at === e.last_scored_at && prev.identity_id < e.identity_id)))));
        if (!ordered) p.push('entries_not_in_rank_order:' + e.identity_id);
      }
    });
    var expect = sha256(canonical({
      season_id: board.season_id, tier: board.tier,
      rules_hash: board.rules_hash, entries: entries
    }));
    if (board.board_hash !== expect) p.push('board_hash_mismatch');
    return p;
  }

  // Engagement ledger: separate, stamped, and walled in both directions —
  // scoring types are rejected here just as engagement is rejected there.
  function engagementSummary(events) {
    var counts = {}, rejected = [];
    (events || []).forEach(function (e) {
      if (!e || ENGAGEMENT_TYPES.indexOf(e.type) < 0) {
        rejected.push({ event_id: (e && e.event_id) || null, reason: 'not_engagement_type' });
        return;
      }
      if (!IDENTITY.test(e.identity_id || '')) {
        rejected.push({ event_id: e.event_id || null, reason: 'identity_not_pseudonymous' });
        return;
      }
      counts[e.type] = (counts[e.type] || 0) + 1;
    });
    return {
      capability_evidence: false, engagement_included_in_scoring: false,
      live_write: false, promotion_eligible: false, training_eligible: false,
      note: ENGAGEMENT_NOTE, counts: counts, rejected: rejected
    };
  }

  // Hash-chained event log (integrity only, not secrecy).
  function chainEvents(events) {
    var prev = '0'.repeat(64);
    return (events || []).map(function (e) {
      var entry = JSON.parse(JSON.stringify(e));
      entry.prev_hash = prev;
      entry.entry_hash = sha256(canonical(entry));
      prev = entry.entry_hash;
      return entry;
    });
  }
  function verifyChain(chained) {
    var prev = '0'.repeat(64);
    for (var i = 0; i < (chained || []).length; i++) {
      var e = JSON.parse(JSON.stringify(chained[i])), h = e.entry_hash;
      delete e.entry_hash;
      if (e.prev_hash !== prev || sha256(canonical(e)) !== h) return { ok: false, at: i };
      prev = h;
    }
    return { ok: true, head: prev };
  }

  var api = {
    SEASONS_VERSION: SEASONS_VERSION, CEILING: CEILING,
    ENGAGEMENT_NOTE: ENGAGEMENT_NOTE, SCORING_TYPES: SCORING_TYPES,
    ENGAGEMENT_TYPES: ENGAGEMENT_TYPES, TIERS: TIERS,
    DEFAULT_RULES: DEFAULT_RULES, canonical: canonical, sha256: sha256,
    rulesHash: rulesHash, createSeason: createSeason, transition: transition,
    acceptEvent: acceptEvent, scoreSeason: scoreSeason,
    validateBoard: validateBoard, engagementSummary: engagementSummary,
    chainEvents: chainEvents, verifyChain: verifyChain
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaSeasons = api;
})(typeof window !== 'undefined' ? window : globalThis);
