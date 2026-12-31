// Aethyro Verified Connectors — Phase B DESIGN DRAFT (live_write=false).
// Per-user OAuth (GitHub/Notion): each user links THEIR OWN account; no
// shared/owner account backend. Mock flow only: NO live registration,
// accounts, keys, network, public, or promotion. Encrypted per-user token
// vault (injected mock master key), minimal read-only scopes, disconnect/
// revoke, governor/ledger/quarantine integration reusing Phase A.
(function (root) {
  'use strict';
  var A = (typeof require !== 'undefined') ? require('./arena-connectors.js') : root.ArenaConnectors;
  if (!A) throw new Error('phase_a_required_fail_closed');
  function crypto_() {
    var c = (typeof require !== 'undefined') && require('crypto');
    if (!c) throw new Error('crypto_unavailable_fail_closed');
    return c;
  }
  function sha256(s) { return crypto_().createHash('sha256').update(String(s), 'utf8').digest('hex'); }
  function b64url(buf) { return Buffer.from(buf).toString('base64url'); }

  // Minimal read-only scope allowlists (Phase B). Anything else rejected.
  var PROVIDERS = {
    github: { connector_id: 'github', name: 'GitHub', auth_type: 'oauth2', live: false,
      authorize_url_template: 'https://github.com/login/oauth/authorize?client_id={client_id}&redirect_uri={redirect_uri}&scope={scope}&state={state}&code_challenge={code_challenge}&code_challenge_method=S256',
      read_scopes: ['read:user', 'repo:status', 'read:org'],
      actions: [
        { action_id: 'list_repos', class: 'read', scope: 'repo:status', input_schema: { type: 'object' }, output_schema: { type: 'array' }, checker_id: 'connector.schema.v1' },
        { action_id: 'list_issues', class: 'read', scope: 'repo:status', input_schema: { type: 'object' }, output_schema: { type: 'array' }, checker_id: 'connector.schema.v1' },
        { action_id: 'create_issue', class: 'write', scope: null, requires_approval: true, input_schema: { type: 'object' }, output_schema: { type: 'object' }, checker_id: 'connector.schema.v1' }
      ] },
    notion: { connector_id: 'notion', name: 'Notion', auth_type: 'oauth2', live: false,
      authorize_url_template: 'https://api.notion.com/v1/oauth/authorize?client_id={client_id}&response_type=code&owner=user&redirect_uri={redirect_uri}&state={state}',
      read_scopes: ['read_content', 'read_user_info'],
      actions: [
        { action_id: 'search_pages', class: 'read', scope: 'read_content', input_schema: { type: 'object' }, output_schema: { type: 'array' }, checker_id: 'connector.schema.v1' },
        { action_id: 'create_page', class: 'write', scope: null, requires_approval: true, input_schema: { type: 'object' }, output_schema: { type: 'object' }, checker_id: 'connector.schema.v1' }
      ] }
  };
  function validateScopes(providerId, scopes) {
    var p = PROVIDERS[providerId];
    if (!p) return { ok: false, problems: ['provider_unknown'] };
    var problems = [];
    (scopes || []).forEach(function (s) {
      if (p.read_scopes.indexOf(s) < 0) problems.push('scope_not_read_allowlisted:' + s);
    });
    if (!scopes || !scopes.length) problems.push('scopes_missing');
    return { ok: problems.length === 0, problems: problems };
  }

  // ---- Encrypted per-user token vault (mock master key injected) ----
  // Record: {user_id, connector_id, status, scopes, iv, tag, ciphertext,
  //          token_hash, created_at, revoked_at} — never plaintext.
  // Per-user key = HMAC(master, user_id|connector_id); AES-256-GCM.
  function createVault(masterKey) {
    if (!masterKey || String(masterKey).length < 16) throw new Error('master_key_required_mock_only');
    var records = {}; // key user_id|connector_id
    function recKey(u, c) { return u + '|' + c; }
    function userKey(u, c) {
      return crypto_().createHmac('sha256', String(masterKey)).update(u + '|' + c).digest();
    }
    function store(userId, connectorId, token, scopes) {
      var sv = validateScopes(connectorId, scopes);
      if (!sv.ok) return { ok: false, reason: sv.problems.join(',') };
      if (!userId || !token) return { ok: false, reason: 'user_or_token_missing' };
      var iv = crypto_().randomBytes(12);
      var cipher = crypto_().createCipheriv('aes-256-gcm', userKey(userId, connectorId), iv);
      cipher.setAAD(Buffer.from(recKey(userId, connectorId)));
      var ct = Buffer.concat([cipher.update(String(token), 'utf8'), cipher.final()]);
      records[recKey(userId, connectorId)] = {
        user_id: userId, connector_id: connectorId, status: 'connected',
        scopes: scopes.slice(), iv: b64url(iv), tag: b64url(cipher.getAuthTag()),
        ciphertext: b64url(ct), token_hash: sha256(token),
        created_at: new Date().toISOString(), revoked_at: null, live_write: false
      };
      return { ok: true, status: 'connected', live_write: false };
    }
    function decryptFor(userId, connectorId) {
      var r = records[recKey(userId, connectorId)];
      if (!r || r.status !== 'connected') return null;
      try {
        var d = crypto_().createDecipheriv('aes-256-gcm', userKey(userId, connectorId),
          Buffer.from(r.iv, 'base64url'));
        d.setAAD(Buffer.from(recKey(userId, connectorId)));
        d.setAuthTag(Buffer.from(r.tag, 'base64url'));
        return Buffer.concat([d.update(Buffer.from(r.ciphertext, 'base64url')), d.final()]).toString('utf8');
      } catch (e) { return null; }
    }
    function status(userId, connectorId) {
      var r = records[recKey(userId, connectorId)];
      if (!r) return { status: 'not_connected', live_write: false };
      return { status: r.status, scopes: r.scopes.slice(), token_hash: r.token_hash, live_write: false };
    }
    function disconnect(userId, connectorId) {
      var r = records[recKey(userId, connectorId)];
      if (!r) return { ok: false, reason: 'not_connected' };
      r.status = 'revoked'; r.ciphertext = ''; r.iv = ''; r.tag = '';
      r.revoked_at = new Date().toISOString();
      return { ok: true, status: 'revoked', live_write: false };
    }
    return { store: store, decryptFor: decryptFor, status: status, disconnect: disconnect,
      _recordsForTest: function () { return records; }, live_write: false };
  }

  // ---- OAuth mock flow: state single-use, user+connector bound, PKCE ----
  function createOAuthFlow(vault, ledger) {
    var pending = {}; // state_hash -> {user_id, connector_id, scopes, challenge, expires}
    function begin(userId, connectorId, scopes, opts) {
      opts = opts || {};
      var sv = validateScopes(connectorId, scopes);
      if (!sv.ok) return { ok: false, reason: sv.problems.join(',') };
      var state = b64url(crypto_().randomBytes(32));
      var verifier = b64url(crypto_().randomBytes(32));
      var challenge = b64url(crypto_().createHash('sha256').update(verifier).digest());
      pending[sha256(state)] = { user_id: userId, connector_id: connectorId,
        scopes: scopes.slice(), challenge: challenge,
        expires: Date.now() + (opts.ttl_ms || 10 * 60 * 1000) };
      ledger.append({ type: 'oauth_begin', user_hash: sha256(userId), connector: connectorId,
        scopes: scopes.slice(), decision: 'allow', reason: 'state_issued' });
      return { ok: true, state: state, code_verifier: verifier, code_challenge: challenge,
        authorize_url_template: PROVIDERS[connectorId].authorize_url_template, live_write: false };
    }
    // Mock token exchange: caller supplies mock token; no network.
    function complete(state, userId, connectorId, verifier, mockToken, grantedScopes) {
      var key = sha256(state || '');
      var p = pending[key];
      if (!p) return deny('state_unknown_or_replayed');
      delete pending[key]; // single-use regardless of outcome
      if (Date.now() > p.expires) return deny('state_expired');
      if (p.user_id !== userId || p.connector_id !== connectorId) return deny('state_binding_mismatch');
      var ch = b64url(crypto_().createHash('sha256').update(String(verifier || '')).digest());
      if (ch !== p.challenge) return deny('pkce_mismatch');
      var granted = grantedScopes || p.scopes;
      var extra = granted.filter(function (s) { return p.scopes.indexOf(s) < 0; });
      if (extra.length) return deny('scope_escalation:' + extra.join(','));
      var stored = vault.store(userId, connectorId, mockToken, granted);
      if (!stored.ok) return deny(stored.reason);
      ledger.append({ type: 'oauth_complete', user_hash: sha256(userId), connector: connectorId,
        scopes: granted.slice(), token_hash: sha256(mockToken), decision: 'allow', reason: 'connected' });
      return { ok: true, status: 'connected', live_write: false };
      function deny(reason) {
        ledger.append({ type: 'oauth_complete', user_hash: sha256(userId || ''), connector: connectorId,
          decision: 'deny', reason: reason });
        return { ok: false, reason: reason, live_write: false };
      }
    }
    return { begin: begin, complete: complete, live_write: false };
  }

  // ---- Per-user invoke: token isolation + governor + quarantine + ledger ----
  function createUserConnector(providerId, vault, handler, ledger) {
    var p = PROVIDERS[providerId];
    if (!p) throw new Error('provider_unknown');
    var manifest = { connector_id: p.connector_id, name: p.name, auth_type: 'oauth2',
      live: false, scopes: p.read_scopes.slice(), actions: p.actions };
    var inner = A.createConnector(manifest, handler, ledger);
    function invoke(userId, actionId, input, ctx) {
      var st = vault.status(userId, providerId);
      if (st.status !== 'connected') {
        ledger.append({ type: 'invoke', user_hash: sha256(userId || ''), connector: providerId,
          action: actionId, decision: 'deny', reason: 'not_connected_or_revoked' });
        return { status: 'denied', reason: 'not_connected_or_revoked', live_write: false };
      }
      // Token must decrypt under THIS user's key; never exposed to handler.
      if (!vault.decryptFor(userId, providerId)) {
        ledger.append({ type: 'invoke', user_hash: sha256(userId), connector: providerId,
          action: actionId, decision: 'deny', reason: 'token_decrypt_failed' });
        return { status: 'denied', reason: 'token_decrypt_failed', live_write: false };
      }
      return inner.invoke(actionId, input, ctx);
    }
    function disconnect(userId) {
      var r = vault.disconnect(userId, providerId);
      ledger.append({ type: 'disconnect', user_hash: sha256(userId || ''), connector: providerId,
        decision: r.ok ? 'allow' : 'deny', reason: r.ok ? 'revoked_wiped' : r.reason });
      return r;
    }
    return { invoke: invoke, disconnect: disconnect, manifest: manifest, live_write: false };
  }

  var api = { PROVIDERS: PROVIDERS, validateScopes: validateScopes, createVault: createVault,
    createOAuthFlow: createOAuthFlow, createUserConnector: createUserConnector, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaConnectorsPhaseB = api;
})(typeof window !== 'undefined' ? window : globalThis);
