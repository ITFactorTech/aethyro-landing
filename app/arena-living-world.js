// Aethyro Arena Living World — live-state layer + city zoom-ins +
// connector docks (local draft, no live write, NOT public, no promotion,
// no fake activity, no keys/OAuth).
// Prereg: docs/arena-living-world-prereg-2026-12-30.md
// "Live-state" = deterministic fold of recorded ledger events only: each
// building's state is replayed through arena-ledger.js (chain re-verified,
// every transition re-validated), and every visual property is a fixed
// formula over event/registry fields. There is no feed, no queue, no agent,
// and no connected account in the sources, so none are invented — glow is
// presentation only. Docks are the 39 unconnected catalog manifests.
(function (root) {
  'use strict';
  var Ledger = (typeof require !== 'undefined')
    ? require('./arena-ledger.js') : root.ArenaLedger;
  if (!Ledger) throw new Error('arena_ledger_required_fail_closed');

  var WORLD_VERSION = 1;
  var HEX64 = /^[0-9a-f]{64}$/;
  var WORLD_KEYS = ['world_version', 'name', 'prereg', 'source', 'ceiling',
    'public_claim', 'live_write', 'promotion', 'live_state', 'summary',
    'districts', 'buildings', 'docks', 'dock_categories', 'excluded',
    'world_hash'];
  var BUILDING_KEYS = ['capability_id', 'district_id', 'kind',
    'evidence_tier', 'tier_label', 'outcome', 'retention_status',
    'promotion_state', 'ceiling', 'threshold_ref', 'mechanism', 'record',
    'baseline', 'candidate', 'state', 'visual', 'events'];
  var STATE_KEYS = ['recorded', 'baseline_determination',
    'candidate_determination', 'capability_outcome', 'retention_status',
    'promotion_state', 'events_applied', 'rolled_back'];
  var VISUAL_KEYS = ['height_units', 'lit_windows', 'beacon', 'colour_class'];
  var EVENT_KEYS = ['seq', 'type', 'timestamp', 'entry_hash', 'prev_hash',
    'summary'];
  var DISTRICT_KEYS = ['district_id', 'label', 'kind', 'building_ids',
    'counts'];
  var DOCK_KEYS = ['connector_id', 'name', 'category', 'auth_type',
    'read_scopes', 'read_actions', 'gated_actions', 'status', 'live',
    'per_user', 'tier_label', 'note'];
  var CATEGORY_KEYS = ['category', 'count', 'dock_ids'];
  var DISTRICTS = [
    { district_id: 'cap', kind: 'cap', label: 'Capability District' },
    { district_id: 'compose', kind: 'compose', label: 'Composition District' },
    { district_id: 'promo', kind: 'promo', label: 'Custody Tower District' },
  ];
  var CEILING = 'Presentation projection only: 46 pilot bounded-family ' +
    'records (author-generated templates, not promotion-tier, not public ' +
    'claims) + 7 promotion-tier custody records (promo1-promo6 + promo-ultimate, retention ' +
    'pending, promotion none) + 39 unconnected connector manifests. ' +
    'Live-state is the fold of recorded ledger events; there is no live ' +
    'feed, no agent, no activity, and no connected account. Not autonomy, ' +
    'not general intelligence. Adds no claim any record or manifest lacks.';
  var LIVE_NOTE = 'State below is a deterministic fold of recorded ledger ' +
    'events, recomputed at build time. No feed is wired, no queue is ' +
    'wired, nothing is simulated; glow/pulse is presentation only and ' +
    'implies no worker and no activity.';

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
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function worldHash(w) {
    return sha256(canonical({ source: w && w.source,
      live_state: w && w.live_state, summary: w && w.summary,
      districts: w && w.districts, buildings: w && w.buildings,
      docks: w && w.docks, dock_categories: w && w.dock_categories,
      excluded: w && w.excluded }));
  }

  // Re-verify one record's ledger: hash chain + every transition, then fold.
  function foldRecord(events, capabilityId) {
    var problems = [];
    if (!Array.isArray(events) || events.length === 0)
      return { ok: false, problems: ['events_missing'], state: null };
    events.forEach(function (ev, i) {
      if (ev.capability_id !== capabilityId)
        problems.push('event_capability_mismatch:' + i);
      var prev = i ? events[i - 1].entry_hash : 'GENESIS';
      if (ev.prev_hash !== prev) problems.push('prev_hash_mismatch:' + i);
      var body = { schema_version: ev.schema_version,
        validator_version: ev.validator_version, type: ev.type,
        capability_id: ev.capability_id, payload: ev.payload,
        timestamp: ev.timestamp, prev_hash: ev.prev_hash };
      if (Ledger.hash(canonical(body)).hex !== ev.entry_hash)
        problems.push('entry_hash_mismatch:' + i);
      var reason = Ledger.validate(Ledger.project(events.slice(0, i), capabilityId), ev);
      if (reason) problems.push('illegal_transition:' + i + ':' + reason);
    });
    var s = Ledger.project(events, capabilityId);
    var state = {};
    STATE_KEYS.forEach(function (k) { state[k] = s[k]; });
    return { ok: problems.length === 0, problems: problems, state: state,
      head: events[events.length - 1].entry_hash };
  }

  // Fixed visual formula (prereg rule 3). Validator recomputes exactly this.
  function visualFor(candidateCounts, outcome, evidenceTier) {
    var n = (candidateCounts && candidateCounts.n) || 0;
    var ratio = n ? (candidateCounts.correct_pass || 0) / n : 0;
    return { height_units: 1 + Math.round(9 * ratio),
      lit_windows: Math.round(12 * ratio),
      beacon: outcome === 'acquisition',
      colour_class: evidenceTier === 'promotion' ? 'promotion' : 'pilot' };
  }
  function eventSummary(ev) {
    var p = ev.payload || {};
    return p.determination || p.outcome || p.family || '';
  }

  // Project registry + record files + catalog manifests into the world.
  // Throws (fail closed) if any record chain/transition fails verification.
  function projectWorld(reg, recordsByPath, catalog) {
    var buildings = (reg.entries || []).map(function (e) {
      var rec = recordsByPath && recordsByPath[e.record.path];
      if (!rec) throw new Error('record_missing_fail_closed:' + e.record.path);
      var fold = foldRecord(rec.events, e.capability_id);
      if (!fold.ok)
        throw new Error('ledger_fold_failed:' + e.capability_id + ':' +
          fold.problems.join(','));
      if (fold.head !== e.record.ledger_head_hash)
        throw new Error('ledger_head_mismatch:' + e.capability_id);
      return {
        capability_id: e.capability_id, district_id: e.kind, kind: e.kind,
        evidence_tier: e.evidence_tier, tier_label: e.tier_label,
        outcome: e.outcome, retention_status: e.retention_status,
        promotion_state: e.promotion_state, ceiling: e.ceiling,
        threshold_ref: e.threshold_ref, mechanism: clone(e.mechanism),
        record: clone(e.record), baseline: clone(e.baseline),
        candidate: clone(e.candidate), state: fold.state,
        visual: visualFor(e.candidate && e.candidate.counts, e.outcome,
          e.evidence_tier),
        events: rec.events.map(function (ev, i) {
          return { seq: i, type: ev.type, timestamp: ev.timestamp,
            entry_hash: ev.entry_hash, prev_hash: ev.prev_hash,
            summary: eventSummary(ev) };
        }),
      };
    });
    var docks = (catalog || []).map(function (m) {
      return { connector_id: m.connector_id, name: m.name,
        category: m.category, auth_type: m.auth_type,
        read_scopes: clone(m.read_scopes),
        read_actions: m.actions.filter(function (a) { return a.class === 'read'; })
          .map(function (a) { return a.action_id; }),
        gated_actions: m.actions.filter(function (a) { return a.class !== 'read'; })
          .map(function (a) { return { action_id: a.action_id, class: a.class }; }),
        status: 'not_connected', live: false, per_user: m.per_user === true,
        tier_label: m.tier_label, note: m.note || '' };
    });
    var districts = DISTRICTS.map(function (d) {
      var bs = buildings.filter(function (b) { return b.district_id === d.district_id; });
      return { district_id: d.district_id, label: d.label, kind: d.kind,
        building_ids: bs.map(function (b) { return b.capability_id; }),
        counts: { total: bs.length,
          pilot: bs.filter(function (b) { return b.evidence_tier === 'pilot'; }).length,
          promotion: bs.filter(function (b) { return b.evidence_tier === 'promotion'; }).length,
          ledger_events: bs.reduce(function (n, b) { return n + b.events.length; }, 0) } };
    });
    var catNames = [];
    docks.forEach(function (d) {
      if (catNames.indexOf(d.category) < 0) catNames.push(d.category);
    });
    catNames.sort();
    var dockCategories = catNames.map(function (cat) {
      var ids = docks.filter(function (d) { return d.category === cat; })
        .map(function (d) { return d.connector_id; });
      return { category: cat, count: ids.length, dock_ids: ids };
    });
    var eventTypes = {}, latest = null, totalEvents = 0;
    buildings.forEach(function (b) {
      b.events.forEach(function (ev) {
        totalEvents++;
        eventTypes[ev.type] = (eventTypes[ev.type] || 0) + 1;
        if (ev.timestamp && (!latest || ev.timestamp > latest)) latest = ev.timestamp;
      });
    });
    var byTier = { pilot: 0, promotion: 0 }, byKind = { cap: 0, compose: 0, promo: 0 };
    buildings.forEach(function (b) {
      if (byTier[b.evidence_tier] != null) byTier[b.evidence_tier]++;
      if (byKind[b.kind] != null) byKind[b.kind]++;
    });
    var w = {
      world_version: WORLD_VERSION, name: 'arena-living-world',
      prereg: 'docs/arena-living-world-prereg-2026-12-30.md',
      source: { registry: 'app/arena-skill-registry.json',
        registry_hash: reg.registry_hash,
        registry_entries: (reg.entries || []).length,
        catalog: 'app/arena-connectors-catalog.js',
        catalog_count: (catalog || []).length },
      ceiling: CEILING, public_claim: false, live_write: false,
      promotion: 'none',
      live_state: { feed: 'none', simulated: false, queue: 'not_wired',
        ledger_events: totalEvents, event_types: eventTypes,
        latest_event_timestamp: latest, note: LIVE_NOTE },
      summary: { buildings: buildings.length, by_tier: byTier,
        by_kind: byKind, districts: districts.length, docks: docks.length,
        dock_categories: dockCategories.length, ledger_events: totalEvents },
      districts: districts, buildings: buildings, docks: docks,
      dock_categories: dockCategories, excluded: clone(reg.excluded || []),
    };
    w.world_hash = worldHash(w);
    return w;
  }

  function allowlist(obj, keys, label, problems) {
    if (!obj || typeof obj !== 'object') { problems.push(label + '_missing'); return; }
    Object.keys(obj).forEach(function (k) {
      if (keys.indexOf(k) < 0) problems.push(label + '_key_not_allowlisted:' + k);
    });
    keys.forEach(function (k) {
      if (!(k in obj)) problems.push(label + '_field_missing:' + k);
    });
  }

  // Validate world alone (structure/anti-fake-life/derived values) and,
  // when sources are given, fidelity against registry+records+catalog.
  // sources = { reg, recordsByPath, catalog } (any subset checked).
  function validateWorld(w, sources) {
    var problems = [];
    if (!w || typeof w !== 'object') return { valid: false, problems: ['world_missing'] };
    allowlist(w, WORLD_KEYS, 'world', problems);
    if (w.world_version !== WORLD_VERSION) problems.push('world_version_unknown');
    if (w.public_claim !== false) problems.push('public_claim_not_false');
    if (w.live_write !== false) problems.push('live_write_not_false');
    if (w.promotion !== 'none') problems.push('promotion_not_none');
    if (!w.ceiling) problems.push('ceiling_missing');
    var ls = w.live_state || {};
    if (ls.feed !== 'none') problems.push('feed_not_none_fake_live');
    if (ls.simulated !== false) problems.push('simulated_not_false');
    if (ls.queue !== 'not_wired') problems.push('queue_not_not_wired');
    if (!Array.isArray(w.buildings) || w.buildings.length === 0) {
      problems.push('buildings_missing');
      return { valid: false, problems: problems };
    }
    if (!Array.isArray(w.docks) || w.docks.length === 0) problems.push('docks_missing');

    var seen = {}, byTier = { pilot: 0, promotion: 0 },
      byKind = { cap: 0, compose: 0, promo: 0 },
      eventTypes = {}, latest = null, totalEvents = 0;
    w.buildings.forEach(function (b) {
      var id = (b && b.capability_id) || '(missing id)';
      if (!b || typeof b !== 'object') { problems.push(id + ':building_missing'); return; }
      allowlist(b, BUILDING_KEYS, id + ':building', problems);
      allowlist(b.state, STATE_KEYS, id + ':state', problems);
      allowlist(b.visual, VISUAL_KEYS, id + ':visual', problems);
      if (seen[id]) problems.push(id + ':duplicate_building');
      seen[id] = true;
      if (byTier[b.evidence_tier] != null) byTier[b.evidence_tier]++;
      else problems.push(id + ':tier_unknown');
      if (byKind[b.kind] != null) byKind[b.kind]++;
      else problems.push(id + ':kind_unknown');
      if (b.district_id !== b.kind) problems.push(id + ':district_not_kind');
      if (b.evidence_tier === 'pilot' && !/PILOT/.test(b.tier_label || ''))
        problems.push(id + ':pilot_label_missing');
      if (b.evidence_tier === 'pilot' && !/not promotion-tier/i.test(b.ceiling || ''))
        problems.push(id + ':pilot_ceiling_missing_not_promotion');
      if (b.evidence_tier === 'promotion' && !/PROMOTION/.test(b.tier_label || ''))
        problems.push(id + ':promotion_label_missing');
      if (b.promotion_state !== 'none') problems.push(id + ':promotion_state_not_none');
      if (b.retention_status !== 'pending') problems.push(id + ':retention_not_pending');
      // Folded state must agree with the building's claimed outcome fields.
      var s = b.state || {};
      if (s.recorded !== true) problems.push(id + ':state_not_recorded');
      if (s.capability_outcome !== b.outcome)
        problems.push(id + ':state_outcome_mismatch');
      if (s.retention_status !== b.retention_status)
        problems.push(id + ':state_retention_mismatch');
      if (s.promotion_state !== b.promotion_state)
        problems.push(id + ':state_promotion_mismatch');
      if (s.rolled_back !== false) problems.push(id + ':state_rolled_back');
      if (!Array.isArray(b.events) || b.events.length === 0) {
        problems.push(id + ':events_missing'); return;
      }
      if (s.events_applied !== b.events.length)
        problems.push(id + ':state_events_applied_mismatch');
      if (!b.record || b.record.events !== b.events.length)
        problems.push(id + ':record_event_count_mismatch');
      var head = b.events[b.events.length - 1].entry_hash;
      if (!b.record || b.record.ledger_head_hash !== head)
        problems.push(id + ':record_head_mismatch');
      b.events.forEach(function (ev, i) {
        allowlist(ev, EVENT_KEYS, id + ':event' + i, problems);
        if (ev.seq !== i) problems.push(id + ':event_seq_mismatch:' + i);
        if (Ledger.EVENTS.indexOf(ev.type) < 0)
          problems.push(id + ':event_type_unknown:' + ev.type);
        if (!HEX64.test(ev.entry_hash || ''))
          problems.push(id + ':event_hash_malformed:' + i);
        var prev = i ? b.events[i - 1].entry_hash : 'GENESIS';
        if (ev.prev_hash !== prev) problems.push(id + ':event_prev_mismatch:' + i);
        totalEvents++;
        eventTypes[ev.type] = (eventTypes[ev.type] || 0) + 1;
        if (ev.timestamp && (!latest || ev.timestamp > latest)) latest = ev.timestamp;
      });
      var wantVisual = visualFor(b.candidate && b.candidate.counts,
        b.outcome, b.evidence_tier);
      if (canonical(b.visual) !== canonical(wantVisual))
        problems.push(id + ':visual_off_formula');
    });

    // Districts recomputed from buildings.
    var wantDistricts = DISTRICTS.map(function (d) {
      var bs = w.buildings.filter(function (b) { return b && b.district_id === d.district_id; });
      return { district_id: d.district_id, label: d.label, kind: d.kind,
        building_ids: bs.map(function (b) { return b.capability_id; }),
        counts: { total: bs.length,
          pilot: bs.filter(function (b) { return b.evidence_tier === 'pilot'; }).length,
          promotion: bs.filter(function (b) { return b.evidence_tier === 'promotion'; }).length,
          ledger_events: bs.reduce(function (n, b) { return n + (b.events || []).length; }, 0) } };
    });
    (w.districts || []).forEach(function (d, i) {
      allowlist(d, DISTRICT_KEYS, 'district' + i, problems);
    });
    if (canonical(w.districts) !== canonical(wantDistricts))
      problems.push('districts_mismatch');

    // Docks: unconnected manifests only.
    var dockSeen = {};
    (w.docks || []).forEach(function (d) {
      var id = (d && d.connector_id) || '(missing dock)';
      if (!d || typeof d !== 'object') { problems.push(id + ':dock_missing'); return; }
      allowlist(d, DOCK_KEYS, id + ':dock', problems);
      if (dockSeen[id]) problems.push(id + ':duplicate_dock');
      dockSeen[id] = true;
      if (d.status !== 'not_connected') problems.push(id + ':dock_status_not_not_connected');
      if (d.live !== false) problems.push(id + ':dock_live_not_false');
      if (d.per_user !== true) problems.push(id + ':dock_not_per_user');
      if (!/PILOT/.test(d.tier_label || '')) problems.push(id + ':dock_tier_label_missing');
      (d.gated_actions || []).forEach(function (a) {
        if (['write', 'public', 'spend'].indexOf(a.class) < 0)
          problems.push(id + ':gated_action_class_bad:' + a.action_id);
        if (Object.keys(a).sort().join(',') !== 'action_id,class')
          problems.push(id + ':gated_action_keys_bad:' + a.action_id);
      });
      var gatedIds = (d.gated_actions || []).map(function (a) { return a.action_id; });
      (d.read_actions || []).forEach(function (a) {
        if (gatedIds.indexOf(a) >= 0)
          problems.push(id + ':action_both_read_and_gated:' + a);
      });
    });
    var catNames = [];
    (w.docks || []).forEach(function (d) {
      if (d && catNames.indexOf(d.category) < 0) catNames.push(d.category);
    });
    catNames.sort();
    var wantCats = catNames.map(function (cat) {
      var ids = w.docks.filter(function (d) { return d.category === cat; })
        .map(function (d) { return d.connector_id; });
      return { category: cat, count: ids.length, dock_ids: ids };
    });
    (w.dock_categories || []).forEach(function (c, i) {
      allowlist(c, CATEGORY_KEYS, 'dock_category' + i, problems);
    });
    if (canonical(w.dock_categories) !== canonical(wantCats))
      problems.push('dock_categories_mismatch');

    // Derived live_state + summary recomputed, never asserted.
    if (ls.ledger_events !== totalEvents) problems.push('live_state_event_count_mismatch');
    if (canonical(ls.event_types) !== canonical(eventTypes))
      problems.push('live_state_event_types_mismatch');
    if (ls.latest_event_timestamp !== latest)
      problems.push('live_state_latest_timestamp_mismatch');
    var sum = w.summary || {};
    if (sum.buildings !== w.buildings.length) problems.push('summary_buildings_mismatch');
    if (canonical(sum.by_tier) !== canonical(byTier)) problems.push('summary_by_tier_mismatch');
    if (canonical(sum.by_kind) !== canonical(byKind)) problems.push('summary_by_kind_mismatch');
    if (sum.districts !== (w.districts || []).length) problems.push('summary_districts_mismatch');
    if (sum.docks !== (w.docks || []).length) problems.push('summary_docks_mismatch');
    if (sum.dock_categories !== (w.dock_categories || []).length)
      problems.push('summary_dock_categories_mismatch');
    if (sum.ledger_events !== totalEvents) problems.push('summary_ledger_events_mismatch');
    if (!HEX64.test(w.world_hash || '')) problems.push('world_hash_malformed');
    else if (w.world_hash !== worldHash(w)) problems.push('world_hash_mismatch');

    // Fidelity against sources, when provided.
    var src = sources || {};
    if (src.reg) {
      if (!w.source || w.source.registry_hash !== src.reg.registry_hash)
        problems.push('source_registry_hash_mismatch');
      if (!w.source || w.source.registry_entries !== (src.reg.entries || []).length)
        problems.push('source_registry_entries_mismatch');
      if (canonical(w.excluded) !== canonical(src.reg.excluded || []))
        problems.push('excluded_mismatch');
      if (w.buildings.length !== (src.reg.entries || []).length)
        problems.push('building_count_not_registry_entries');
      var byId = {};
      (src.reg.entries || []).forEach(function (e) { byId[e.capability_id] = e; });
      w.buildings.forEach(function (b) {
        var e = b && byId[b.capability_id];
        if (!e) { problems.push((b && b.capability_id) + ':building_not_in_registry'); return; }
        ['kind', 'evidence_tier', 'tier_label', 'outcome', 'retention_status',
         'promotion_state', 'ceiling', 'threshold_ref', 'mechanism', 'record',
         'baseline', 'candidate'].forEach(function (k) {
          if (canonical(b[k]) !== canonical(e[k]))
            problems.push(b.capability_id + ':field_mismatch:' + k);
        });
        if (src.recordsByPath) {
          var rec = src.recordsByPath[e.record.path];
          if (!rec) { problems.push(b.capability_id + ':record_source_missing'); return; }
          var fold = foldRecord(rec.events, e.capability_id);
          if (!fold.ok) problems.push(b.capability_id + ':source_fold_failed:' + fold.problems.join(','));
          if (canonical(b.state) !== canonical(fold.state))
            problems.push(b.capability_id + ':state_not_fold_of_record');
          var wantEvents = (rec.events || []).map(function (ev, i) {
            return { seq: i, type: ev.type, timestamp: ev.timestamp,
              entry_hash: ev.entry_hash, prev_hash: ev.prev_hash,
              summary: eventSummary(ev) };
          });
          if (canonical(b.events) !== canonical(wantEvents))
            problems.push(b.capability_id + ':events_not_record_events');
          // Event payload counts must match the registry counts shown.
          (rec.events || []).forEach(function (ev) {
            var p = ev.payload || {};
            var side = ev.type === 'BASELINE_EVALUATED' ? e.baseline
              : ev.type === 'CANDIDATE_EVALUATED' ? e.candidate : null;
            if (side && side.counts &&
                (p.n !== side.counts.n || p.correct_pass !== side.counts.correct_pass ||
                 p.wrong_pass !== side.counts.wrong_pass ||
                 p.abstained !== side.counts.abstained))
              problems.push(b.capability_id + ':payload_counts_mismatch:' + ev.type);
          });
        }
      });
    }
    if (src.catalog) {
      if (!w.source || w.source.catalog_count !== src.catalog.length)
        problems.push('source_catalog_count_mismatch');
      if ((w.docks || []).length !== src.catalog.length)
        problems.push('dock_count_not_catalog');
      var manById = {};
      src.catalog.forEach(function (m) { manById[m.connector_id] = m; });
      (w.docks || []).forEach(function (d) {
        var m = d && manById[d.connector_id];
        if (!m) { problems.push((d && d.connector_id) + ':dock_not_in_catalog'); return; }
        var want = { connector_id: m.connector_id, name: m.name,
          category: m.category, auth_type: m.auth_type,
          read_scopes: m.read_scopes,
          read_actions: m.actions.filter(function (a) { return a.class === 'read'; })
            .map(function (a) { return a.action_id; }),
          gated_actions: m.actions.filter(function (a) { return a.class !== 'read'; })
            .map(function (a) { return { action_id: a.action_id, class: a.class }; }),
          status: 'not_connected', live: false, per_user: m.per_user === true,
          tier_label: m.tier_label, note: m.note || '' };
        if (canonical(d) !== canonical(want))
          problems.push(d.connector_id + ':dock_not_manifest');
        m.actions.forEach(function (a) {
          if (a.class !== 'read' && a.scope !== null)
            problems.push(d.connector_id + ':manifest_gated_scope_not_null:' + a.action_id);
          if (a.class === 'read' && m.read_scopes.indexOf(a.scope) < 0)
            problems.push(d.connector_id + ':manifest_read_scope_not_allowlisted:' + a.action_id);
        });
      });
    }
    return { valid: problems.length === 0, problems: problems,
      counts: { buildings: w.buildings.length, by_tier: byTier,
        by_kind: byKind, ledger_events: totalEvents,
        docks: (w.docks || []).length } };
  }

  // --- Holographic renderer (catalog mock palette, exact reuse) ---
  var CSS = [
    ':root{--bg:#05070d;--orange:#ff4d00;--cyan:#00d4ff;--text:#e8f4ff;--muted:#8fb8cc}',
    '*{box-sizing:border-box}',
    'body{margin:0;background:radial-gradient(900px 500px at 50% -10%,rgba(0,212,255,.16),transparent),radial-gradient(700px 400px at 85% 10%,rgba(255,77,0,.13),transparent),var(--bg);color:var(--text);font-family:system-ui,sans-serif;line-height:1.6}',
    'main{max-width:1100px;margin:0 auto;padding:2.5rem 1.25rem}',
    'h1{font-size:clamp(1.8rem,4vw,2.6rem);margin:0 0 .5rem;text-shadow:0 0 24px rgba(0,212,255,.45)}',
    'h2{font-size:1.25rem;margin:1.6rem 0 .5rem;text-shadow:0 0 16px rgba(0,212,255,.35)}',
    'h3{font-size:1.05rem;margin:.2rem 0 .4rem}',
    'a{color:var(--cyan);text-underline-offset:3px}',
    '.badge{font-size:.75rem;color:var(--orange);border:1px solid var(--orange);border-radius:999px;padding:.15rem .6rem;vertical-align:middle;box-shadow:0 0 14px rgba(255,77,0,.35)}',
    '.muted{color:var(--muted);max-width:76ch}',
    '.banner{border:1px solid rgba(255,77,0,.55);border-radius:16px;padding:1rem 1.25rem;background:rgba(255,77,0,.05);box-shadow:0 0 24px rgba(255,77,0,.12)}',
    '.strip{display:flex;flex-wrap:wrap;gap:.6rem;margin:1rem 0}',
    '.stat{border:1px solid rgba(0,212,255,.4);border-radius:12px;padding:.55rem .9rem;background:rgba(0,212,255,.06);backdrop-filter:blur(4px)}',
    '.stat b{color:var(--cyan)}',
    '.city{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:1rem;perspective:1200px}',
    '.district{border:1px solid rgba(0,212,255,.35);border-radius:16px;padding:1rem;background:linear-gradient(160deg,rgba(0,212,255,.09),rgba(255,77,0,.05));transition:transform .35s,opacity .35s,box-shadow .35s}',
    '.district.promo{border-color:rgba(255,77,0,.6)}',
    'main[data-zoom="district"] .district:not(.active),main[data-zoom="building"] .district:not(.active){opacity:.28;filter:saturate(.4)}',
    '.district.active{transform:scale(1.02);box-shadow:0 18px 44px rgba(0,212,255,.22)}',
    '.skyline{display:flex;align-items:flex-end;gap:4px;min-height:190px;border-bottom:2px solid rgba(0,212,255,.5);padding-top:.6rem;overflow-x:auto}',
    '.tower{flex:1 0 26px;min-height:44px;border:1px solid rgba(0,212,255,.55);border-bottom:none;border-radius:6px 6px 0 0;background:linear-gradient(180deg,rgba(0,212,255,.28),rgba(0,212,255,.05));color:var(--text);cursor:pointer;position:relative;padding:0;font:inherit}',
    '.tower.promotion{border-color:var(--orange);background:linear-gradient(180deg,rgba(255,77,0,.4),rgba(255,77,0,.06));box-shadow:0 0 18px rgba(255,77,0,.35)}',
    '.tower:hover,.tower.active{box-shadow:0 0 20px rgba(0,212,255,.55)}',
    '.tower .beacon{display:block;width:7px;height:7px;border-radius:50%;background:var(--cyan);margin:5px auto 0;box-shadow:0 0 10px var(--cyan);animation:pulse 2.6s ease-in-out infinite}',
    '.tower.promotion .beacon{background:var(--orange);box-shadow:0 0 12px var(--orange)}',
    '@keyframes pulse{0%,100%{opacity:.45}50%{opacity:1}}',
    '.tower .win{display:block;height:5px;margin:4px 5px;background:rgba(232,244,255,.75);border-radius:2px}',
    '.tower .win.off{background:rgba(143,184,204,.18)}',
    '.zoom-btn,.chip{min-height:44px;border-radius:10px;background:rgba(0,212,255,.06);color:var(--cyan);border:1px solid rgba(0,212,255,.4);padding:.55rem .9rem;font:inherit;cursor:pointer}',
    '.zoom-btn:hover,.chip:hover{box-shadow:0 0 16px rgba(0,212,255,.4)}',
    '.dock-cat{margin:1rem 0}',
    '.chips{display:flex;flex-wrap:wrap;gap:.5rem}',
    '.chip{color:var(--text)}',
    '.chip.active{border-color:var(--orange);box-shadow:0 0 16px rgba(255,77,0,.4)}',
    '#detail{margin-top:1.4rem;border:1px solid rgba(255,77,0,.45);border-radius:16px;padding:1.2rem;background:rgba(255,77,0,.05)}',
    '.row{display:flex;gap:1rem;margin:.35rem 0}.k{flex:0 0 150px;color:var(--muted)}.v{overflow-wrap:anywhere}',
    '.timeline{margin:.6rem 0;padding-left:1.2rem}.timeline li{margin:.45rem 0;overflow-wrap:anywhere}',
    'code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.88em;overflow-wrap:anywhere}',
    'footer{color:var(--muted);margin-top:2rem;font-size:.9rem;overflow-wrap:anywhere}',
    ':focus-visible{outline:3px solid var(--cyan);outline-offset:2px}',
    '@media(max-width:640px){.row{flex-direction:column;gap:.15rem}.k{flex:none}.zoom-btn{width:100%}}',
    '@media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}}',
  ].join('\n');

  function shortId(id) { return String(id).replace(/^arena\./, ''); }
  function towerHtml(b) {
    var wins = '';
    for (var i = 0; i < 12; i++)
      wins += '<span class="win' + (i < b.visual.lit_windows ? '' : ' off') + '"></span>';
    var h = 56 + b.visual.height_units * 13;
    return '<button type="button" class="tower ' + esc(b.visual.colour_class) +
      '" style="height:' + h + 'px" data-building="' + esc(b.capability_id) +
      '" aria-label="Zoom to building ' + esc(b.capability_id) + ', ' +
      esc(b.tier_label) + '">' +
      (b.visual.beacon ? '<span class="beacon" aria-hidden="true"></span>' : '') +
      wins + '</button>';
  }
  function districtHtml(w, d) {
    var byId = {};
    w.buildings.forEach(function (b) { byId[b.capability_id] = b; });
    return '<section class="district' + (d.kind === 'promo' ? ' promo' : '') +
      '" data-district="' + esc(d.district_id) + '" aria-label="' + esc(d.label) + '">' +
      '<h3>' + esc(d.label) + '</h3>' +
      '<p class="muted">' + d.counts.total + ' buildings (' + d.counts.pilot +
      ' pilot, ' + d.counts.promotion + ' promotion-tier) · ' +
      d.counts.ledger_events + ' ledger events</p>' +
      '<div class="skyline">' +
      d.building_ids.map(function (id) { return towerHtml(byId[id]); }).join('') +
      '</div>' +
      '<p><button type="button" class="zoom-btn" data-zoom-district="' +
      esc(d.district_id) + '">Zoom into ' + esc(d.label) + '</button></p>' +
      '<p class="muted">' + d.building_ids.map(function (id) {
        return esc(shortId(id));
      }).join(' · ') + '</p></section>';
  }
  function dockRingHtml(w) {
    var byId = {};
    w.docks.forEach(function (d) { byId[d.connector_id] = d; });
    return w.dock_categories.map(function (c) {
      return '<div class="dock-cat" data-dock-category="' + esc(c.category) + '">' +
        '<h3>' + esc(c.category) + ' docks (' + c.count + ')</h3>' +
        '<div class="chips">' + c.dock_ids.map(function (id) {
          var d = byId[id];
          return '<button type="button" class="chip" data-dock="' + esc(id) +
            '" aria-label="Zoom to dock ' + esc(d.name) + ', not connected">' +
            esc(d.name) + '</button>';
        }).join('') + '</div></div>';
    }).join('\n');
  }
  function staticListHtml(w) {
    var bs = w.buildings.map(function (b) {
      return '<li><strong>' + esc(b.capability_id) + '</strong> — ' +
        esc(b.tier_label) + ' · outcome ' + esc(b.outcome) +
        ' · retention ' + esc(b.retention_status) + ' · promotion ' +
        esc(b.promotion_state) + ' · ' + b.events.length +
        ' ledger events · head <code>' + esc(b.record.ledger_head_hash) +
        '</code></li>';
    }).join('');
    var ds = w.docks.map(function (d) {
      return '<li><strong>' + esc(d.name) + '</strong> (' + esc(d.category) +
        ') — not connected · read scopes: ' + esc(d.read_scopes.join(', ')) +
        ' · gated: ' + esc(d.gated_actions.map(function (a) {
          return a.action_id + ' (' + a.class + ')';
        }).join(', ')) + '</li>';
    }).join('');
    return '<h2>All buildings (static list)</h2><ul>' + bs + '</ul>' +
      '<h2>All connector docks (static list)</h2><ul>' + ds + '</ul>';
  }

  // Inline zoom script: view state only. No network, no storage, no writes.
  var ZOOM_JS = [
    'var W=JSON.parse(document.getElementById("world-model").textContent);',
    'var main=document.querySelector("main"),detail=document.getElementById("detail");',
    'function esc(s){return String(s==null?"":s).replace(/[&<>"\']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;","\'":"&#39;"}[c]})}',
    'function row(k,v){return \'<div class="row"><span class="k">\'+esc(k)+\'</span><span class="v">\'+v+\'</span></div>\'}',
    'function clearActive(){document.querySelectorAll(".active").forEach(function(el){el.classList.remove("active")})}',
    'function overview(){main.dataset.zoom="overview";clearActive();',
    'detail.innerHTML="<h2>City overview</h2><p class=muted>Pick a district, a tower, or a connector dock to zoom in. Zoom is view state only: nothing is fetched, stored, or written.</p>"}',
    'function showDistrict(id){var d=W.districts.find(function(x){return x.district_id===id});if(!d)return overview();',
    'main.dataset.zoom="district";clearActive();',
    'var sec=document.querySelector(\'[data-district="\'+id+\'"]\');if(sec)sec.classList.add("active");',
    'detail.innerHTML="<h2>"+esc(d.label)+"</h2>"+row("Buildings",d.counts.total+" ("+d.counts.pilot+" pilot, "+d.counts.promotion+" promotion-tier)")+row("Ledger events",String(d.counts.ledger_events))+row("Towers",d.building_ids.map(esc).join("<br>"))+\'<p class=muted>Select a tower in this district to zoom to its ledger timeline.</p>\'}',
    'function showBuilding(id){var b=W.buildings.find(function(x){return x.capability_id===id});if(!b)return overview();',
    'main.dataset.zoom="building";clearActive();',
    'var sec=document.querySelector(\'[data-district="\'+b.district_id+\'"]\');if(sec)sec.classList.add("active");',
    'var tw=document.querySelector(\'[data-building="\'+id+\'"]\');if(tw)tw.classList.add("active");',
    'var tl=b.events.map(function(ev){return "<li><strong>"+esc(ev.type)+"</strong> "+esc(ev.summary)+" · "+esc(ev.timestamp)+"<br><code>entry "+esc(ev.entry_hash)+"</code><br><code>prev "+esc(ev.prev_hash)+"</code></li>"}).join("");',
    'detail.innerHTML="<h2>"+esc(b.capability_id)+"</h2>"+row("Tier",esc(b.tier_label))+row("Folded state","recorded="+b.state.recorded+", baseline="+esc(b.state.baseline_determination)+", candidate="+esc(b.state.candidate_determination)+", outcome="+esc(b.state.capability_outcome)+", retention="+esc(b.state.retention_status)+", promotion="+esc(b.state.promotion_state)+", events applied="+b.state.events_applied)+row("Baseline counts",b.baseline.counts.correct_pass+"/"+b.baseline.counts.n+" correct-pass, wrong-PASS "+b.baseline.counts.wrong_pass+", abstained "+b.baseline.counts.abstained)+row("Candidate counts",b.candidate.counts.correct_pass+"/"+b.candidate.counts.n+" correct-pass, wrong-PASS "+b.candidate.counts.wrong_pass+", abstained "+b.candidate.counts.abstained)+row("Visual (formula)","height "+b.visual.height_units+"/10, lit windows "+b.visual.lit_windows+"/12, beacon "+b.visual.beacon)+row("Ceiling",esc(b.ceiling))+row("Threshold",esc(b.threshold_ref))+row("Mechanism","<code>"+esc(b.mechanism.path)+"@sha256:"+esc(b.mechanism.sha256)+"</code>")+row("Record","<code>"+esc(b.record.path)+"</code> · head <code>"+esc(b.record.ledger_head_hash)+"</code>")+"<h3>Ledger timeline ("+b.events.length+" events)</h3><ol class=timeline>"+tl+"</ol>"}',
    'function showDock(id){var d=W.docks.find(function(x){return x.connector_id===id});if(!d)return overview();',
    'main.dataset.zoom="dock";clearActive();',
    'var chip=document.querySelector(\'[data-dock="\'+id+\'"]\');if(chip)chip.classList.add("active");',
    'detail.innerHTML="<h2>"+esc(d.name)+" dock</h2>"+row("Status","not connected — manifest only, no live account, no sign-in link on this draft")+row("Category / auth",esc(d.category)+" · "+esc(d.auth_type)+" · per-user")+row("Tier",esc(d.tier_label))+row("Read scopes",esc(d.read_scopes.join(", ")))+row("Read actions",esc(d.read_actions.join(", ")))+row("Gated actions",esc(d.gated_actions.map(function(a){return a.action_id+" ("+a.class+", approval-gated)"}).join(", ")))+(d.note?row("Note",esc(d.note)):"")}',
    'function route(){var h=location.hash.replace(/^#\\//,"");var p=h.split("/");',
    'if(p[0]==="district"&&p[1])showDistrict(decodeURIComponent(p[1]));',
    'else if(p[0]==="building"&&p[1])showBuilding(decodeURIComponent(p[1]));',
    'else if(p[0]==="dock"&&p[1])showDock(decodeURIComponent(p[1]));',
    'else overview()}',
    'document.querySelectorAll("[data-zoom-district]").forEach(function(el){el.addEventListener("click",function(){location.hash="#/district/"+el.dataset.zoomDistrict})});',
    'document.querySelectorAll("[data-building]").forEach(function(el){el.addEventListener("click",function(){location.hash="#/building/"+encodeURIComponent(el.dataset.building)})});',
    'document.querySelectorAll("[data-dock]").forEach(function(el){el.addEventListener("click",function(){location.hash="#/dock/"+el.dataset.dock})});',
    'document.getElementById("zoom-out").addEventListener("click",function(){location.hash="#/"});',
    'document.addEventListener("keydown",function(e){if(e.key==="Escape")location.hash="#/"});',
    'window.addEventListener("hashchange",route);route();',
  ].join('\n');

  function renderWorldHtml(w) {
    var ls = w.live_state, s = w.summary;
    var excluded = (w.excluded || []).map(function (x) {
      return '<li>' + esc(x.file) + ' — ' + esc(x.reason) + '</li>';
    }).join('');
    var modelJson = JSON.stringify(w).replace(/</g, '\\u003c');
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8"/>\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1.0"/>\n' +
      '<meta name="robots" content="noindex, nofollow"/>\n' +
      '<title>Aethyro Arena — Living World (local draft, ledger state only)</title>\n' +
      '<style>\n' + CSS + '\n</style><link rel="stylesheet" href="../holographic-theme.css"/>\n</head>\n<body>\n' +
      '<main data-zoom="overview">\n' +
      '<h1>Living World <span class="badge">DRAFT — not live, not public</span></h1>\n' +
      '<div class="banner"><strong>Real records only — no fake life.</strong> ' +
      'This city is a deterministic projection of recorded ledger events: ' +
      s.buildings + ' buildings = ' + s.by_tier.pilot + ' pilot-tier + ' +
      s.by_tier.promotion + ' promotion-tier (promo1-promo6 + promo-ultimate), folded from ' +
      s.ledger_events + ' ledger events, plus ' + s.docks +
      ' unconnected connector docks. Retention pending on every building; ' +
      'promotion: none. ' + esc(w.ceiling) + ' ' +
      '<a href="./arena-index.html">All Arena draft surfaces</a> · ' +
      '<a href="./arena-agent-village.html">Agent Village</a> · ' +
      '<a href="./arena-connectors-catalog.html">Connector Catalog</a></div>\n' +
      '<div class="strip" aria-label="Live-state summary">' +
      '<span class="stat">feed <b>none</b></span>' +
      '<span class="stat">simulated <b>false</b></span>' +
      '<span class="stat">queue <b>not_wired</b></span>' +
      '<span class="stat">ledger events <b>' + ls.ledger_events + '</b></span>' +
      '<span class="stat">latest recorded event <b>' +
      esc(ls.latest_event_timestamp) + '</b></span>' +
      '<span class="stat">docks connected <b>0/' + s.docks + '</b></span></div>\n' +
      '<p class="muted">' + esc(ls.note) + ' Tower height and lit windows are ' +
      'a fixed formula over candidate correct-pass counts; the beacon marks ' +
      'a folded acquisition outcome. Orange = promotion-tier custody tower; ' +
      'cyan = pilot-tier.</p>\n' +
      '<p><button type="button" class="zoom-btn" id="zoom-out">Zoom out to city overview (Esc)</button></p>\n' +
      '<h2>City districts — zoom in</h2>\n<div class="city">\n' +
      w.districts.map(function (d) { return districtHtml(w, d); }).join('\n') +
      '\n</div>\n' +
      '<h2>Connector docks — zoom in</h2>\n' +
      '<p class="muted">Per-user manifests only. Every dock is not connected; ' +
      'read scopes are minimal, write/spend/public actions stay ' +
      'approval-gated, and this draft carries no sign-in links and no keys.</p>\n' +
      dockRingHtml(w) + '\n' +
      '<section id="detail" aria-live="polite"><h2>City overview</h2>' +
      '<p class="muted">Pick a district, a tower, or a connector dock to zoom in.</p></section>\n' +
      '<noscript>' + staticListHtml(w) + '</noscript>\n' +
      '<h2>Excluded — not buildings, never rendered as work</h2>\n<ul>' +
      excluded + '</ul>\n' +
      '<footer>Prereg: ' + esc(w.prereg) + ' · registry_hash ' +
      esc(w.source.registry_hash) + ' · world_hash ' + esc(w.world_hash) +
      ' · local draft, noindex, live_write=false, public_claim=false, ' +
      'promotion: none</footer>\n</main>\n' +
      '<script type="application/json" id="world-model">' + modelJson + '</' + 'script>\n' +
      '<script>\n' + ZOOM_JS + '\n</' + 'script><script src="../holographic-theme.js" defer></script>\n</body>\n</html>\n';
  }

  var api = { WORLD_VERSION: WORLD_VERSION, WORLD_KEYS: WORLD_KEYS,
    BUILDING_KEYS: BUILDING_KEYS, DOCK_KEYS: DOCK_KEYS, DISTRICTS: DISTRICTS,
    CEILING: CEILING, canonical: canonical, sha256: sha256,
    worldHash: worldHash, foldRecord: foldRecord, visualFor: visualFor,
    projectWorld: projectWorld, validateWorld: validateWorld,
    renderWorldHtml: renderWorldHtml, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaLivingWorld = api;
})(typeof window !== 'undefined' ? window : globalThis);
