// Aethyro Arena draft surfaces index — pure manifest/validator/renderer
// (local draft, noindex, no live write, NOT public, no promotion).
// Prereg: docs/arena-index-prereg-2026-12-30.md
// Integration only: links existing draft surfaces with honest tier labels.
// Linking pilot and promotion-tier surfaces from one page merges nothing,
// promotes nothing, and adds no claim any linked record lacks. Labels are
// recomputed from source facts by the validator — a swapped, softened, or
// count-drifted label fails closed.
(function (root) {
  'use strict';
  var INDEX_VERSION = 1;
  var MODEL_KEYS = ['index_version', 'name', 'prereg', 'ceiling',
    'public_claim', 'live_write', 'promotion', 'facts', 'entries',
    'index_hash'];
  var ENTRY_KEYS = ['id', 'title', 'href', 'kind', 'tier_label', 'ceiling',
    'public_claim', 'live_write', 'promotion'];
  var CEILING = 'Index of local drafts only: not public, not evidence, ' +
    'not general intelligence. Pilot-tier surfaces (author-generated ' +
    'templates, bounded families) and the one promotion-tier surface ' +
    '(promo1, Terry-held seed custody, retention pending, promotion ' +
    'none) stay separate; this page merges no tiers and promotes ' +
    'nothing. Public launch and wording require Terry\'s approval.';

  // Fixed surface set: id -> href/kind. Order is presentation order;
  // pilot and promotion proof cards are separate entries, never blended.
  var SURFACES = [
    { id: 'proof-cards', title: 'Proof Cards', href: './arena-proof-cards.html', kind: 'proof_card' },
    { id: 'promo1-proof-card', title: 'Promo1 Proof Card', href: './arena-promo1-proof-card.html', kind: 'proof_card' },
    { id: 'checker', title: 'Challenge the Checker', href: './arena.html', kind: 'challenge' },
    { id: 'challenge-mode', title: 'Challenge Mode — quarantine intake', href: './arena-challenge.html', kind: 'challenge' },
    { id: 'agent-village', title: 'Agent Village', href: './arena-agent-village.html', kind: 'village' },
    { id: 'seasons', title: 'Seasons + Leaderboard', href: './arena-seasons.html', kind: 'seasons' },
    { id: 'skill-registry', title: 'Verified Skill Registry (JSON)', href: './arena-skill-registry.json', kind: 'registry' },
  ];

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
  function indexHash(m) {
    return sha256(canonical({ facts: m && m.facts, entries: m && m.entries }));
  }

  // The one honest label+ceiling per surface, derived from source facts.
  // Validator recomputes these; anything else on an entry is rejected.
  function expectedText(id, f) {
    var reg = f.registry, pc = f.proof_cards, vil = f.village;
    switch (id) {
      case 'proof-cards': return {
        tier_label: pc.count >= reg.pilot
          ? 'PILOT TIER ONLY — all ' + pc.count + ' pilot cards rendered; ' +
            'the registry holds ' + reg.pilot + ' pilot entries'
          : 'PILOT TIER ONLY — ' + pc.count + ' cards rendered; ' +
            'the registry holds ' + reg.pilot + ' pilot entries, so this ' +
            'page lags the registry and a missing card is not a result',
        ceiling: 'Author-generated templates, solo developer/set-generator ' +
          'overlap, bounded families. Not promotion-tier evidence, not a ' +
          'public claim. Retention checkpoints pending.' };
      case 'promo1-proof-card': return {
        tier_label: 'PROMOTION TIER — one bounded family (' +
          f.promo1.capability_id + '), Terry-held seed custody, ' +
          'reveal verified against the pre-scoring commitment',
        ceiling: 'That custody fact is the whole tier claim. Retention ' +
          'checkpoints pending, promotion: none, not public. Listed ' +
          'separately from pilot cards; the tiers do not blend.' };
      case 'checker': return {
        tier_label: 'NO TIER — interactive checker demo, no capability claim',
        ceiling: 'Recomputes a few supported claim shapes and abstains on ' +
          'everything else. A demo interaction is not evidence and scores ' +
          'nothing.' };
      case 'challenge-mode': return {
        tier_label: 'NO TIER — quarantine intake draft, no verdict, no capability claim',
        ceiling: 'Browser-local screening only: no network, no storage, ' +
          'live_write=false, raw submissions never stored. Nothing here ' +
          'answers, rejects, or learns from a challenge.' };
      case 'agent-village': return {
        tier_label: 'MIXED TIERS, KEPT SEPARATE — ' + vil.total + ' plots = ' +
          vil.pilot + ' pilot + ' + vil.promotion + ' promotion-tier (promo1-promo6 + promo-ultimate)',
        ceiling: 'Read-only projection of the skill registry. No agents, ' +
          'no activity, queue not_wired — empty is shown as empty. Not a ' +
          'society of agents, not autonomy.' };
      case 'seasons': return {
        tier_label: 'SYNTHETIC FIXTURE — no real participants, no real scoring',
        ceiling: 'Rank orders verified receipts inside one synthetic ' +
          'season under frozen rules; engagement never scores and rank ' +
          'is not capability evidence. Pilot/promotion boards separate.' };
      case 'skill-registry': return {
        tier_label: 'MIXED TIERS, KEPT SEPARATE — ' + reg.total + ' entries = ' +
          reg.pilot + ' pilot + ' + reg.promotion + ' promotion-tier (promo1-promo6 + promo-ultimate)',
        ceiling: '"Verified" means record/mechanism hashes and ledger ' +
          'chains recomputed — integrity, not secrecy, not general ' +
          'intelligence, not promotion. Registry hash ' + reg.hash + '.' };
      default: return null;
    }
  }

  function buildIndex(facts) {
    var entries = SURFACES.map(function (s) {
      var t = expectedText(s.id, facts);
      return { id: s.id, title: s.title, href: s.href, kind: s.kind,
        tier_label: t.tier_label, ceiling: t.ceiling,
        public_claim: false, live_write: false, promotion: 'none' };
    });
    var m = { index_version: INDEX_VERSION, name: 'arena-draft-index',
      prereg: 'docs/arena-index-prereg-2026-12-30.md', ceiling: CEILING,
      public_claim: false, live_write: false, promotion: 'none',
      facts: clone(facts), entries: entries, index_hash: '' };
    m.index_hash = indexHash(m);
    return m;
  }

  function validateIndex(m, facts) {
    var problems = [];
    var bad = function (p) { problems.push(p); };
    if (!m || typeof m !== 'object') return { valid: false, problems: ['not_an_object'] };
    Object.keys(m).forEach(function (k) {
      if (MODEL_KEYS.indexOf(k) < 0) bad('extra_key:' + k);
    });
    MODEL_KEYS.forEach(function (k) { if (!(k in m)) bad('missing_key:' + k); });
    if (m.index_version !== INDEX_VERSION) bad('index_version');
    if (m.ceiling !== CEILING) bad('ceiling_altered');
    if (m.public_claim !== false) bad('public_claim_not_false');
    if (m.live_write !== false) bad('live_write_not_false');
    if (m.promotion !== 'none') bad('promotion_not_none');
    var f = m.facts || {};
    // Facts must be internally consistent and, when the caller supplies
    // freshly-read source facts, identical to them (count drift fails).
    if (facts && canonical(f) !== canonical(facts)) bad('facts_drift_from_source');
    var reg = f.registry || {}, pc = f.proof_cards || {},
        vil = f.village || {}, sea = f.seasons || {}, pro = f.promo1 || {};
    if (reg.pilot + reg.promotion !== reg.total) bad('registry_counts_inconsistent');
    if (!(pc.count >= 0) || pc.count > reg.pilot) bad('proof_card_count_impossible');
    if (vil.total !== reg.total || vil.pilot !== reg.pilot ||
        vil.promotion !== reg.promotion) bad('village_counts_vs_registry');
    if (vil.agents !== 0 || vil.activity_events !== 0 ||
        vil.queue !== 'not_wired') bad('village_activity_invented');
    if (sea.synthetic !== true) bad('seasons_not_synthetic');
    if (pro.tier !== 'promotion') bad('promo1_tier_not_promotion');
    if (!/^[0-9a-f]{64}$/.test(reg.hash || '')) bad('registry_hash_shape');

    var entries = Array.isArray(m.entries) ? m.entries : [];
    if (entries.length !== SURFACES.length) bad('entry_count');
    var seen = {};
    entries.forEach(function (e, i) {
      var want = SURFACES[i];
      if (!e || typeof e !== 'object') { bad('entry_not_object:' + i); return; }
      Object.keys(e).forEach(function (k) {
        if (ENTRY_KEYS.indexOf(k) < 0) bad('entry_extra_key:' + e.id + ':' + k);
      });
      if (seen[e.id]) bad('duplicate_surface:' + e.id);
      seen[e.id] = true;
      if (!want || e.id !== want.id) { bad('surface_order_or_unknown:' + e.id); return; }
      if (e.title !== want.title) bad('title_altered:' + e.id);
      if (e.kind !== want.kind) bad('kind_altered:' + e.id);
      if (e.href !== want.href) bad('href_altered:' + e.id);
      if (!/^\.\/[a-z0-9.-]+$/.test(e.href || '')) bad('href_not_relative:' + e.id);
      var t = expectedText(e.id, f);
      if (!t || e.tier_label !== t.tier_label) bad('tier_label_altered:' + e.id);
      if (!t || e.ceiling !== t.ceiling) bad('ceiling_altered:' + e.id);
      if (e.public_claim !== false) bad('entry_public_claim:' + e.id);
      if (e.live_write !== false) bad('entry_live_write:' + e.id);
      if (e.promotion !== 'none') bad('entry_promotion:' + e.id);
    });
    SURFACES.forEach(function (s) {
      if (!seen[s.id]) bad('missing_surface:' + s.id);
    });
    if (m.index_hash !== indexHash(m)) bad('index_hash_mismatch');
    return { valid: problems.length === 0, problems: problems };
  }

  // Static HTML render. No scripts, no external refs, noindex.
  function renderIndexHtml(m) {
    var cards = m.entries.map(function (e) {
      return '<article class="surface" data-surface="' + esc(e.id) + '">' +
        '<div class="tier">' + esc(e.tier_label) + '</div>' +
        '<h2><a href="' + esc(e.href) + '">' + esc(e.title) + '</a></h2>' +
        '<p>' + esc(e.ceiling) + '</p>' +
        '<footer>local draft · noindex · live_write=false · ' +
        'public_claim=false · promotion: none</footer></article>';
    }).join('\n');
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8"/>\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1.0"/>\n' +
      '<meta name="robots" content="noindex, nofollow"/>\n' +
      '<title>Aethyro Arena — Draft Surfaces Index (local draft, not public)</title>\n' +
      '<style>body{font-family:system-ui,sans-serif;background:#0b0e14;color:#e6e6e6;margin:0;padding:2rem 1rem}' +
      '.wrap{max-width:820px;margin:0 auto}.banner{border:1px solid #f59e0b;border-radius:12px;padding:1rem 1.25rem;line-height:1.55}' +
      '.surface{border:1px solid #2a3242;border-radius:16px;padding:1.25rem 1.5rem;margin:1rem 0;background:#11161f}' +
      '.tier{font-weight:800;letter-spacing:.03em;color:#fbbf24}' +
      '.surface h2{margin:.4rem 0}.surface a{color:#7dd3fc}' +
      '.surface footer{color:#9aa7ba;font-size:.85rem}' +
      'footer.page{color:#9aa7ba;margin-top:2rem;line-height:1.55;overflow-wrap:anywhere}:focus-visible{outline:3px solid #7dd3fc;outline-offset:2px}</style>\n' +
      '<link rel="stylesheet" href="./arena-polish.css"/>\n</head>\n<body>\n<main class="wrap">\n' +
      '<h1>Aethyro Arena — draft surfaces</h1>\n' +
      '<div class="banner"><strong>Local draft index — not public.</strong> ' +
      esc(m.ceiling) + '</div>\n' + cards + '\n' +
      '<footer class="page">Prereg: ' + esc(m.prereg) + ' · index_hash ' +
      esc(m.index_hash) + ' · registry_hash ' + esc(m.facts.registry.hash) +
      ' · noindex, live_write=false, public_claim=false, promotion: none</footer>\n' +
      '</main>\n</body>\n</html>\n';
  }

  var api = { INDEX_VERSION: INDEX_VERSION, SURFACES: SURFACES,
    CEILING: CEILING, buildIndex: buildIndex, validateIndex: validateIndex,
    renderIndexHtml: renderIndexHtml, indexHash: indexHash,
    expectedText: expectedText, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaIndex = api;
})(typeof window !== 'undefined' ? window : globalThis);
