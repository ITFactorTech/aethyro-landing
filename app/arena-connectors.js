// Aethyro Verified Connectors — Phase A (local draft, live_write=false).
// Manifest schema + capability-registry entries + governor gate + quarantine
// intake reuse + hash-chained action ledger + dry-run executor (injected
// mock handler only). NO live accounts, keys, network, public, or promotion.
// Governor: reads auto; writes queue for human approval; spend/public gated
// (deny here). External payloads screened fail-closed via organic intake.
(function (root) {
  'use strict';
  var VERSION = 1;
  var AUTH_TYPES = ['oauth2', 'api_key', 'none'];
  var CLASSES = ['read', 'write', 'spend', 'public'];
  var ID_RE = /^[a-z][a-z0-9_.-]{2,63}$/;

  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ':' + canonical(v[k]);
    }).join(',') + '}';
  }
  function sha256(str) {
    var c = (typeof require !== 'undefined') && require('crypto');
    if (!c) throw new Error('sha256_unavailable_fail_closed');
    return c.createHash('sha256').update(str, 'utf8').digest('hex');
  }
  function screenText(text) {
    // Reuse organic-intake quarantine screening; fail closed if unavailable.
    try {
      var I = (typeof require !== 'undefined') && require('./arena-organic-intake.js');
      if (!I || typeof I.screen !== 'function') return { ok: false, reasons: ['screen_unavailable_fail_closed'] };
      return I.screen(String(text));
    } catch (e) { return { ok: false, reasons: ['screen_error_fail_closed'] }; }
  }

  // ---- Manifest schema ----
  function validateManifest(m) {
    var p = [];
    if (!m || typeof m !== 'object') return { ok: false, problems: ['manifest_missing'] };
    if (!ID_RE.test(m.connector_id || '')) p.push('connector_id_invalid');
    if (!m.name || typeof m.name !== 'string') p.push('name_missing');
    if (AUTH_TYPES.indexOf(m.auth_type) < 0) p.push('auth_type_unknown');
    if (m.live !== false) p.push('live_not_false_phase_a');
    if (!Array.isArray(m.scopes) || !m.scopes.length) p.push('scopes_missing');
    if (!Array.isArray(m.actions) || !m.actions.length) p.push('actions_missing');
    var seen = {};
    (m.actions || []).forEach(function (a) {
      if (!a || !ID_RE.test(a.action_id || '')) { p.push('action_id_invalid'); return; }
      if (seen[a.action_id]) p.push('action_id_duplicate:' + a.action_id);
      seen[a.action_id] = true;
      if (CLASSES.indexOf(a.class) < 0) p.push('action_class_unknown:' + a.action_id);
      if (!a.input_schema || typeof a.input_schema !== 'object') p.push('input_schema_missing:' + a.action_id);
      if (!a.output_schema || typeof a.output_schema !== 'object') p.push('output_schema_missing:' + a.action_id);
      if (!a.checker_id) p.push('checker_missing:' + a.action_id);
      if (a.class !== 'read' && a.requires_approval !== true) p.push('non_read_must_require_approval:' + a.action_id);
    });
    return { ok: p.length === 0, problems: p };
  }
  function manifestHash(m) { return sha256(canonical(m)); }

  // ---- Capability-registry integration ----
  // One entry per action; tier pilot only in Phase A, never laundered upward.
  function registryEntries(m) {
    var v = validateManifest(m);
    if (!v.ok) throw new Error('invalid_manifest:' + v.problems.join(','));
    var mh = manifestHash(m);
    return m.actions.map(function (a) {
      return {
        capability_id: 'connector.' + m.connector_id + '.' + a.action_id,
        kind: 'connector_action', evidence_tier: 'pilot',
        tier_label: 'PILOT — schema/governor only, no live account',
        ceiling: 'bounded_family_only', claim_scope: 'bounded_family_only',
        action_class: a.class, checker_id: a.checker_id, manifest_hash: mh,
        live_write: false, promotion_state: 'none', public_claim: false
      };
    });
  }

  // ---- Governor gate ----
  function govern(action, ctx) {
    ctx = ctx || {};
    if (!action || CLASSES.indexOf(action.class) < 0)
      return { decision: 'deny', reason: 'unknown_action_class_fail_closed' };
    if (action.class === 'read') return { decision: 'allow', reason: 'read_auto' };
    if (action.class === 'write') {
      if (ctx.human_approved === true && ctx.approver) return { decision: 'allow', reason: 'write_human_approved' };
      return { decision: 'queue', reason: 'write_requires_human_approval' };
    }
    // spend / public: gated, never allowed in Phase A even if "approved" flag set
    return { decision: 'deny', reason: action.class + '_gated_phase_a' };
  }

  // ---- Hash-chained action ledger (hashes only, never raw payloads) ----
  function createLedger() {
    var entries = [];
    function append(ev) {
      var prev = entries.length ? entries[entries.length - 1].entry_hash : 'GENESIS';
      var body = { seq: entries.length, prev_hash: prev, event: ev, live_write: false };
      body.entry_hash = sha256(canonical(body));
      entries.push(body);
      return body;
    }
    function verify() {
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        if (e.prev_hash !== (i ? entries[i - 1].entry_hash : 'GENESIS')) return { ok: false, at: i, reason: 'prev_hash_mismatch' };
        var body = Object.assign({}, e); delete body.entry_hash;
        if (sha256(canonical(body)) !== e.entry_hash) return { ok: false, at: i, reason: 'entry_hash_mismatch' };
      }
      return { ok: true, count: entries.length, live_write: false };
    }
    return { append: append, verify: verify, entries: function () { return entries.slice(); },
      _entriesForTest: function () { return entries; }, live_write: false };
  }

  // ---- Dry-run executor: injected mock handler only, governor enforced ----
  function createConnector(manifest, handler, ledger) {
    var v = validateManifest(manifest);
    if (!v.ok) throw new Error('invalid_manifest:' + v.problems.join(','));
    if (typeof handler !== 'function') throw new Error('handler_required_mock_only');
    ledger = ledger || createLedger();
    var byId = {};
    manifest.actions.forEach(function (a) { byId[a.action_id] = a; });
    function invoke(actionId, input, ctx) {
      var action = byId[actionId];
      var inputHash = sha256(canonical(input == null ? null : input));
      if (!action) {
        ledger.append({ type: 'invoke', connector: manifest.connector_id, action: actionId, input_hash: inputHash, decision: 'deny', reason: 'unknown_action' });
        return { status: 'denied', reason: 'unknown_action', live_write: false };
      }
      // Quarantine-screen inbound payload text before anything trusts it.
      var scr = screenText(JSON.stringify(input == null ? {} : input));
      if (!scr.ok) {
        ledger.append({ type: 'invoke', connector: manifest.connector_id, action: actionId, input_hash: inputHash, decision: 'deny', reason: 'quarantine_screen', screen_reasons: scr.reasons });
        return { status: 'denied', reason: 'quarantine_screen', screen_reasons: scr.reasons, live_write: false };
      }
      var g = govern(action, ctx);
      if (g.decision !== 'allow') {
        ledger.append({ type: 'invoke', connector: manifest.connector_id, action: actionId, input_hash: inputHash, decision: g.decision, reason: g.reason });
        return { status: g.decision === 'queue' ? 'queued' : 'denied', reason: g.reason, live_write: false };
      }
      var out = handler(actionId, input);
      var outScr = screenText(JSON.stringify(out == null ? {} : out));
      if (!outScr.ok) {
        ledger.append({ type: 'invoke', connector: manifest.connector_id, action: actionId, input_hash: inputHash, decision: 'deny', reason: 'output_quarantine_screen', screen_reasons: outScr.reasons });
        return { status: 'denied', reason: 'output_quarantine_screen', live_write: false };
      }
      ledger.append({ type: 'invoke', connector: manifest.connector_id, action: actionId, input_hash: inputHash,
        output_hash: sha256(canonical(out == null ? null : out)), decision: 'allow', reason: g.reason,
        approver: (ctx && ctx.approver) || null });
      return { status: 'ok', output: out, live_write: false };
    }
    return { invoke: invoke, manifest: manifest, ledger: ledger,
      registryEntries: function () { return registryEntries(manifest); }, live_write: false };
  }

  // ---- Schema-example manifests (NOT connected accounts) ----
  var EXAMPLES = {
    github: { connector_id: 'github', name: 'GitHub (example)', auth_type: 'oauth2', live: false,
      scopes: ['repo:read', 'issues:write'],
      actions: [
        { action_id: 'list_repos', class: 'read', input_schema: { type: 'object' }, output_schema: { type: 'array' }, checker_id: 'connector.schema.v1' },
        { action_id: 'create_issue', class: 'write', requires_approval: true, input_schema: { type: 'object', required: ['repo', 'title'] }, output_schema: { type: 'object' }, checker_id: 'connector.schema.v1' },
        { action_id: 'publish_release', class: 'public', requires_approval: true, input_schema: { type: 'object' }, output_schema: { type: 'object' }, checker_id: 'connector.schema.v1' }
      ] },
    notion: { connector_id: 'notion', name: 'Notion (example)', auth_type: 'oauth2', live: false,
      scopes: ['pages:read', 'pages:write'],
      actions: [
        { action_id: 'search_pages', class: 'read', input_schema: { type: 'object' }, output_schema: { type: 'array' }, checker_id: 'connector.schema.v1' },
        { action_id: 'create_page', class: 'write', requires_approval: true, input_schema: { type: 'object', required: ['title'] }, output_schema: { type: 'object' }, checker_id: 'connector.schema.v1' }
      ] }
  };

  var api = { VERSION: VERSION, validateManifest: validateManifest, manifestHash: manifestHash,
    registryEntries: registryEntries, govern: govern, createLedger: createLedger,
    createConnector: createConnector, EXAMPLES: EXAMPLES, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaConnectors = api;
})(typeof window !== 'undefined' ? window : globalThis);
