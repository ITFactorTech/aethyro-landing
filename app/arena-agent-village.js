// Aethyro Arena Agent Village — pure projector/validator/renderer
// (local draft, no live write, NOT public, no promotion, no fake activity).
// Prereg: docs/arena-agent-village-prereg-2026-12-30.md
// The Village is a read-only presentation projection of the verified skill
// registry: one plot per registry entry, fields copied exactly. The registry
// contains no agent identities, queue, or activity, so none are invented —
// agents/activity_events stay empty, queue stays not_wired, and any injected
// fake-activity field fails closed via key allowlists.
(function (root) {
  'use strict';
  var VILLAGE_VERSION = 1;
  var HEX64 = /^[0-9a-f]{64}$/;
  var VILLAGE_KEYS = ['village_version', 'name', 'prereg', 'source', 'ceiling',
    'public_claim', 'live_write', 'promotion', 'agents', 'activity',
    'summary', 'plots', 'excluded', 'village_hash'];
  var PLOT_KEYS = ['capability_id', 'kind', 'evidence_tier', 'tier_label',
    'outcome', 'retention_status', 'promotion_state', 'ceiling',
    'threshold_ref', 'mechanism', 'record', 'receipts', 'baseline', 'candidate'];
  var CEILING = 'Presentation projection of bounded-family records only: ' +
    '46 pilot (author-generated templates, not promotion-tier, not public ' +
    'claims) + 1 promotion-tier custody entry (promo1, retention pending, ' +
    'promotion none). Not a society of agents, not autonomy, not general ' +
    'intelligence. Adds no claim any record lacks.';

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
  function villageHash(v) {
    return sha256(canonical({ source: v && v.source, summary: v && v.summary,
      plots: v && v.plots, excluded: v && v.excluded }));
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  // Project a (pre-validated) registry into the village model. Pure copy:
  // no field is computed from anything but the registry entry itself.
  function projectVillage(reg) {
    var plots = (reg.entries || []).map(function (e) {
      var p = {};
      PLOT_KEYS.forEach(function (k) { p[k] = clone(e[k]); });
      return p;
    });
    var byTier = { pilot: 0, promotion: 0 }, byKind = { cap: 0, compose: 0, promo: 0 };
    plots.forEach(function (p) {
      if (byTier[p.evidence_tier] != null) byTier[p.evidence_tier]++;
      if (byKind[p.kind] != null) byKind[p.kind]++;
    });
    var v = {
      village_version: VILLAGE_VERSION,
      name: 'arena-agent-village',
      prereg: 'docs/arena-agent-village-prereg-2026-12-30.md',
      source: { registry: 'app/arena-skill-registry.json',
        registry_hash: reg.registry_hash, registry_entries: (reg.entries || []).length },
      ceiling: CEILING,
      public_claim: false, live_write: false, promotion: 'none',
      agents: [], // registry holds no agent identities; none invented
      activity: { live: false, simulated: false, queue: 'not_wired',
        activity_events: [],
        note: 'No live or simulated activity. No task queue is wired. ' +
          'Empty is shown as empty; plots below are records, not workers.' },
      summary: { total: plots.length, by_tier: byTier, by_kind: byKind },
      plots: plots,
      excluded: clone(reg.excluded || []),
    };
    v.village_hash = villageHash(v);
    return v;
  }

  // Validate village alone (structure/anti-fake) and, when reg is given,
  // fidelity against the registry it claims to project. Fail closed.
  function validateVillage(v, reg) {
    var problems = [];
    if (!v || typeof v !== 'object') return { valid: false, problems: ['village_missing'] };
    Object.keys(v).forEach(function (k) {
      if (VILLAGE_KEYS.indexOf(k) < 0) problems.push('village_key_not_allowlisted:' + k);
    });
    if (v.village_version !== VILLAGE_VERSION) problems.push('village_version_unknown');
    if (v.public_claim !== false) problems.push('public_claim_not_false');
    if (v.live_write !== false) problems.push('live_write_not_false');
    if (v.promotion !== 'none') problems.push('promotion_not_none');
    if (!v.ceiling) problems.push('ceiling_missing');
    if (!Array.isArray(v.agents) || v.agents.length !== 0)
      problems.push('agents_not_empty_invented_identities');
    var a = v.activity || {};
    if (a.live !== false) problems.push('activity_live_not_false');
    if (a.simulated !== false) problems.push('activity_simulated_not_false');
    if (a.queue !== 'not_wired') problems.push('queue_not_not_wired');
    if (!Array.isArray(a.activity_events) || a.activity_events.length !== 0)
      problems.push('activity_events_not_empty_fake_activity');
    if (!Array.isArray(v.plots) || v.plots.length === 0) {
      problems.push('plots_missing');
      return { valid: false, problems: problems };
    }
    var seen = {}, byTier = { pilot: 0, promotion: 0 }, byKind = { cap: 0, compose: 0, promo: 0 };
    v.plots.forEach(function (p) {
      var id = (p && p.capability_id) || '(missing id)';
      if (!p || typeof p !== 'object') { problems.push(id + ':plot_missing'); return; }
      Object.keys(p).forEach(function (k) {
        if (PLOT_KEYS.indexOf(k) < 0) problems.push(id + ':plot_key_not_allowlisted:' + k);
      });
      PLOT_KEYS.forEach(function (k) {
        if (!(k in p)) problems.push(id + ':plot_field_missing:' + k);
      });
      if (seen[id]) problems.push(id + ':duplicate_plot');
      seen[id] = true;
      if (byTier[p.evidence_tier] != null) byTier[p.evidence_tier]++;
      else problems.push(id + ':tier_unknown');
      if (byKind[p.kind] != null) byKind[p.kind]++;
      else problems.push(id + ':kind_unknown');
      if (p.evidence_tier === 'pilot' && !/PILOT/.test(p.tier_label || ''))
        problems.push(id + ':pilot_label_missing');
      if (p.evidence_tier === 'pilot' && !/not promotion-tier/i.test(p.ceiling || ''))
        problems.push(id + ':pilot_ceiling_missing_not_promotion');
      if (p.evidence_tier === 'promotion' && !/PROMOTION/.test(p.tier_label || ''))
        problems.push(id + ':promotion_label_missing');
      if (p.promotion_state !== 'none') problems.push(id + ':promotion_state_not_none');
      if (p.retention_status !== 'pending') problems.push(id + ':retention_not_pending');
    });
    var s = v.summary || {};
    if (s.total !== v.plots.length) problems.push('summary_total_mismatch');
    if (!s.by_tier || s.by_tier.pilot !== byTier.pilot ||
        s.by_tier.promotion !== byTier.promotion) problems.push('summary_by_tier_mismatch');
    if (!s.by_kind || s.by_kind.cap !== byKind.cap ||
        s.by_kind.compose !== byKind.compose ||
        s.by_kind.promo !== byKind.promo) problems.push('summary_by_kind_mismatch');
    if (!HEX64.test(v.village_hash || '')) problems.push('village_hash_malformed');
    else if (v.village_hash !== villageHash(v)) problems.push('village_hash_mismatch');
    if (reg) {
      if (!v.source || v.source.registry_hash !== reg.registry_hash)
        problems.push('source_registry_hash_mismatch');
      if (!v.source || v.source.registry_entries !== (reg.entries || []).length)
        problems.push('source_registry_entries_mismatch');
      if (canonical(v.excluded) !== canonical(reg.excluded || []))
        problems.push('excluded_mismatch');
      var byId = {};
      (reg.entries || []).forEach(function (e) { byId[e.capability_id] = e; });
      if (v.plots.length !== (reg.entries || []).length)
        problems.push('plot_count_not_registry_entries');
      v.plots.forEach(function (p) {
        var e = p && byId[p.capability_id];
        if (!e) { problems.push((p && p.capability_id) + ':plot_not_in_registry'); return; }
        PLOT_KEYS.forEach(function (k) {
          if (canonical(p[k]) !== canonical(e[k]))
            problems.push(p.capability_id + ':field_mismatch:' + k);
        });
      });
    }
    return { valid: problems.length === 0, problems: problems,
      counts: { total: v.plots.length, by_tier: byTier, by_kind: byKind } };
  }

  function countsLine(label, c) {
    if (!c || !c.counts) return '';
    var n = c.counts;
    return '<div class="row"><span class="k">' + esc(label) + '</span><span class="v">' +
      esc(c.determination || '') + ' — ' + n.correct_pass + '/' + n.n +
      ' correct-pass, ' + n.fully_completed + ' fully completed, wrong-PASS ' +
      n.wrong_pass + ', abstained ' + n.abstained + '</span></div>';
  }
  function plotCard(p) {
    var promo = p.evidence_tier === 'promotion';
    return '<article class="plot' + (promo ? ' promo' : '') + '">' +
      '<h3>' + esc(p.capability_id) + '</h3>' +
      '<div class="tier">' + esc(p.tier_label) + '</div>' +
      '<div class="row"><span class="k">Outcome</span><span class="v">' + esc(p.outcome) +
        ' · retention ' + esc(p.retention_status) + ' · promotion ' + esc(p.promotion_state) + '</span></div>' +
      countsLine('Baseline', p.baseline) + countsLine('Candidate', p.candidate) +
      '<div class="row"><span class="k">Ceiling</span><span class="v">' + esc(p.ceiling) + '</span></div>' +
      '<div class="row"><span class="k">Threshold</span><span class="v">' + esc(p.threshold_ref) + '</span></div>' +
      '<div class="row"><span class="k">Mechanism</span><span class="v">' + esc(p.mechanism.path) +
        '@sha256:' + esc(p.mechanism.sha256) + '</span></div>' +
      '<div class="row"><span class="k">Record</span><span class="v">' + esc(p.record.path) +
        ' · ' + p.record.events + ' events · head ' + esc(p.record.ledger_head_hash) + '</span></div>' +
      '</article>';
  }

  // Static HTML render. No scripts, no external refs, noindex.
  function renderVillageHtml(v) {
    var promo = v.plots.filter(function (p) { return p.evidence_tier === 'promotion'; });
    var pilot = v.plots.filter(function (p) { return p.evidence_tier !== 'promotion'; });
    var excluded = (v.excluded || []).map(function (x) {
      return '<li>' + esc(x.file) + ' — ' + esc(x.reason) + '</li>';
    }).join('');
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8"/>\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1.0"/>\n' +
      '<meta name="robots" content="noindex, nofollow"/>\n' +
      '<title>Aethyro Arena — Agent Village (local draft, real records only)</title>\n' +
      '<style>body{font-family:system-ui,sans-serif;background:#0b0e14;color:#e6e6e6;margin:0;padding:2rem 1rem}' +
      '.wrap{max-width:820px;margin:0 auto}.banner{border:1px solid #f59e0b;border-radius:12px;padding:1rem 1.25rem;line-height:1.55}' +
      '.empty{border:1px dashed #2a3242;border-radius:12px;padding:1rem 1.25rem;margin:1rem 0;color:#9aa4b2;line-height:1.55}' +
      '.plot{border:1px solid #2a3242;border-radius:16px;padding:1.25rem 1.5rem;margin:1rem 0;background:#11161f}' +
      '.plot.promo{border-color:#f59e0b}.tier{font-weight:700;margin:.25rem 0 .75rem}' +
      '.row{display:flex;gap:1rem;margin:.35rem 0}.k{flex:0 0 110px;color:#9aa4b2}.v{overflow-wrap:anywhere}' +
      'h3{margin:.25rem 0;overflow-wrap:anywhere}footer{color:#9aa4b2;margin-top:2rem;line-height:1.55}' +
      'a{color:#7dd3fc}:focus-visible{outline:3px solid #7dd3fc;outline-offset:2px}@media (max-width:640px){.row{flex-direction:column;gap:.15rem}.k{flex:none}}</style>\n' +
      '<link rel="stylesheet" href="./arena-polish.css"/>\n</head>\n<body>\n<main class="wrap">\n' +
      '<h1>Agent Village — local draft</h1>\n' +
      '<div class="banner"><strong>Real records only — no fake activity.</strong> ' +
      'This page is a read-only projection of the verified skill registry: ' +
      v.summary.total + ' plots = ' + v.summary.by_tier.pilot + ' pilot-tier + ' +
      v.summary.by_tier.promotion + ' promotion-tier (promo1-promo6 + promo-ultimate) bounded-family records. ' +
      'Retention pending on every plot; promotion: none; not public. ' +
      '<a href="./arena-index.html">All Arena draft surfaces</a>. ' +
      esc(v.ceiling) + '</div>\n' +
      '<div class="empty"><strong>Agents:</strong> none listed — the registry holds no agent ' +
      'identities, so none are invented here.<br/><strong>Activity:</strong> ' +
      esc(v.activity.note) + '</div>\n' +
      '<h2>Promotion-tier plot (' + promo.length + ')</h2>\n' + promo.map(plotCard).join('\n') +
      '\n<h2>Pilot-tier plots (' + pilot.length + ')</h2>\n' + pilot.map(plotCard).join('\n') +
      '\n<h2>Excluded — not work, never rendered as plots</h2>\n<ul>' + excluded + '</ul>\n' +
      '<footer>Source: ' + esc(v.source.registry) + ' · registry_hash ' +
      esc(v.source.registry_hash) + ' · village_hash ' + esc(v.village_hash) +
      ' · local draft, noindex, live_write=false, public_claim=false</footer>\n' +
      '</main>\n</body>\n</html>\n';
  }

  var api = { VILLAGE_VERSION: VILLAGE_VERSION, PLOT_KEYS: PLOT_KEYS,
    VILLAGE_KEYS: VILLAGE_KEYS, CEILING: CEILING, canonical: canonical,
    sha256: sha256, villageHash: villageHash, projectVillage: projectVillage,
    validateVillage: validateVillage, renderVillageHtml: renderVillageHtml,
    live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaAgentVillage = api;
})(typeof window !== 'undefined' ? window : globalThis);
