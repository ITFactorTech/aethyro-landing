// Aethyro Arena Adversarial Council (local draft, Phase2 arm).
// Prereg: prereg-2026-12-30-arena-adversarial-council.md
// Three separated roles — proposer / verifier / adversary — custody
// separation via SHA-256 token commitments, no self-grading, fail-closed.
// Deterministic dummy agents only: no LLM, no network, live_write=false,
// promotion_eligible=false. Commitments prove token possession, NOT
// real-world identity or organizational separation.
(function (root) {
  'use strict';
  var PREFIX = 'aethyro-arena-council-v1';
  var HEX64 = /^[0-9a-f]{64}$/;
  var ROLES = { proposer: 1, verifier: 1, adversary: 1 };
  var MAX_CLAIM = 200, MAX_ATTACKS = 16, MAX_SESSIONS = 256, MAX_AGENTS = 64;

  function sha256(str) {
    try {
      var c = (typeof require !== 'undefined') && require('crypto');
      if (c) return c.createHash('sha256').update(str, 'utf8').digest('hex');
    } catch (e) { /* fail-closed below */ }
    return null;
  }
  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ':' + canonical(v[k]);
    }).join(',') + '}';
  }
  function core() {
    if (typeof require !== 'undefined') { try { return require('./arena-core.js'); } catch (e) {} }
    return root.ArenaCore || null;
  }
  // Custody commitment: binds token to agent id + role, so a token cannot
  // be replayed under another identity or role.
  function custodyCommitment(agentId, role, token) {
    if (!validId(agentId) || !ROLES[role] || typeof token !== 'string' || token.length < 8) return null;
    return sha256(PREFIX + '\0custody\0' + role + '\0' + agentId + '\0' + token);
  }
  function validId(id) {
    return typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id);
  }
  function validClaim(claim) {
    return typeof claim === 'string' && claim.trim().length >= 1 &&
      claim.length <= MAX_CLAIM && claim.indexOf('\0') === -1;
  }

  function createCouncil() {
    var agents = {};       // id -> {id, role, commitment}
    var commitments = {};  // commitment -> id
    var sessions = {};     // session_id -> session
    var sessionCount = 0;

    function registerAgent(agentId, role, commitment) {
      if (!validId(agentId) || !ROLES[role] || typeof commitment !== 'string' ||
          !HEX64.test(commitment)) return { ok: false, error: 'invalid_registration' };
      if (agents[agentId]) return { ok: false, error: 'duplicate_agent_id' };
      // Same custody under a second id/role = self-grading in disguise.
      if (commitments[commitment]) return { ok: false, error: 'duplicate_custody_commitment' };
      if (Object.keys(agents).length >= MAX_AGENTS) return { ok: false, error: 'agent_cap' };
      agents[agentId] = { id: agentId, role: role, commitment: commitment };
      commitments[commitment] = agentId;
      return { ok: true, agent_id: agentId, role: role };
    }

    // Authenticate transient token against registered commitment.
    function auth(agentId, role, token) {
      var a = agents[agentId];
      if (!a || a.role !== role) return false;
      var actual = custodyCommitment(agentId, role, token);
      if (!actual) return false;
      try {
        var c = require('crypto');
        return c.timingSafeEqual(Buffer.from(a.commitment, 'hex'), Buffer.from(actual, 'hex'));
      } catch (e) { return a.commitment === actual; }
    }

    function appendEvent(session, type, agentId, payload) {
      var prev = session.events.length
        ? session.events[session.events.length - 1].event_hash : 'GENESIS';
      var body = { seq: session.events.length, type: type, agent_id: agentId,
        session_id: session.session_id, payload: payload, prev_hash: prev };
      var h = sha256(PREFIX + '\0event\0' + canonical(body));
      if (!h) return null;
      body.event_hash = h;
      session.events.push(body);
      return body;
    }
    function verifyChain(session) {
      var prev = 'GENESIS';
      for (var i = 0; i < session.events.length; i++) {
        var e = session.events[i];
        if (e.seq !== i || e.prev_hash !== prev || e.session_id !== session.session_id) return false;
        var body = { seq: e.seq, type: e.type, agent_id: e.agent_id,
          session_id: e.session_id, payload: e.payload, prev_hash: e.prev_hash };
        if (sha256(PREFIX + '\0event\0' + canonical(body)) !== e.event_hash) return false;
        prev = e.event_hash;
      }
      return true;
    }

    function fail(session, reason) {
      session.state = 'DECIDED';
      session.verdict = 'FAIL';
      session.reason = reason;
      return { ok: false, verdict: 'FAIL', reason: reason, session_id: session.session_id };
    }

    // Proposer opens a session. Verifier/adversary named up front and must
    // be pairwise distinct from proposer and each other (ids + custody
    // already enforced distinct at registration).
    function propose(sessionId, proposerId, token, claim, verifierId, adversaryId) {
      if (!validId(sessionId) || sessions[sessionId]) return { ok: false, error: 'invalid_or_duplicate_session' };
      if (sessionCount >= MAX_SESSIONS) return { ok: false, error: 'session_cap' };
      if (!validClaim(claim)) return { ok: false, error: 'invalid_claim' };
      var ids = [proposerId, verifierId, adversaryId];
      if (ids[0] === ids[1] || ids[0] === ids[2] || ids[1] === ids[2])
        return { ok: false, error: 'self_grading_roles_not_distinct' };
      if (!agents[verifierId] || agents[verifierId].role !== 'verifier')
        return { ok: false, error: 'verifier_not_registered' };
      if (!agents[adversaryId] || agents[adversaryId].role !== 'adversary')
        return { ok: false, error: 'adversary_not_registered' };
      if (!auth(proposerId, 'proposer', token))
        return { ok: false, error: 'custody_auth_failed' };
      var session = { session_id: sessionId, claim: claim.trim(),
        proposer_id: proposerId, verifier_id: verifierId, adversary_id: adversaryId,
        state: 'PROPOSED', verdict: null, reason: null, attacks: [], events: [],
        live_write: false, promotion_eligible: false };
      if (!appendEvent(session, 'PROPOSE', proposerId,
          { claim: session.claim, verifier_id: verifierId, adversary_id: adversaryId }))
        return { ok: false, error: 'hash_unavailable_fail_closed' };
      sessions[sessionId] = session;
      sessionCount++;
      return { ok: true, session_id: sessionId, state: session.state };
    }

    // Adversary submits counterexample claims (mutations / alternatives).
    function attack(sessionId, adversaryId, token, counterclaims) {
      var s = sessions[sessionId];
      if (!s) return { ok: false, error: 'unknown_session' };
      if (s.state === 'DECIDED') return { ok: false, error: 'already_decided_replay' };
      if (s.state !== 'PROPOSED') return fail(s, 'out_of_order_attack');
      if (adversaryId !== s.adversary_id) return fail(s, 'wrong_adversary');
      if (!auth(adversaryId, 'adversary', token)) return fail(s, 'custody_auth_failed');
      if (!Array.isArray(counterclaims) || counterclaims.length < 1 ||
          counterclaims.length > MAX_ATTACKS ||
          !counterclaims.every(validClaim)) return fail(s, 'invalid_counterclaims');
      s.attacks = counterclaims.map(function (c) { return c.trim(); });
      if (!appendEvent(s, 'ATTACK', adversaryId, { counterclaims: s.attacks }))
        return fail(s, 'hash_unavailable_fail_closed');
      s.state = 'ATTACKED';
      return { ok: true, session_id: sessionId, state: s.state, n_attacks: s.attacks.length };
    }

    // Verifier decides by independent deterministic recomputation only.
    // PASS requires: ordered flow, intact chain, proposal ANSWER, and no
    // counterexample ANSWER-consistent with a different computed result.
    function decide(sessionId, verifierId, token) {
      var s = sessions[sessionId];
      if (!s) return { ok: false, error: 'unknown_session' };
      if (s.state === 'DECIDED') return { ok: false, error: 'already_decided_replay' };
      if (s.state !== 'ATTACKED') return fail(s, 'missing_adversarial_review');
      if (verifierId !== s.verifier_id) return fail(s, 'wrong_verifier');
      if (verifierId === s.proposer_id || verifierId === s.adversary_id)
        return fail(s, 'self_grading');
      if (!auth(verifierId, 'verifier', token)) return fail(s, 'custody_auth_failed');
      if (!verifyChain(s)) return fail(s, 'transcript_tampered');
      var checker = core();
      if (!checker) return fail(s, 'checker_unavailable_fail_closed');
      var proposal = checker.check(s.claim);
      var attackResults = s.attacks.map(function (c) {
        var r = checker.check(c);
        return { claim: c, verdict: r.verdict, computed: r.computed };
      });
      var blocking = attackResults.filter(function (r) {
        return r.verdict === 'ANSWER' && r.computed !== proposal.computed;
      });
      var verdict, reason;
      if (proposal.verdict === 'ABSTAIN') { verdict = 'ABSTAIN'; reason = 'proposal_unverifiable'; }
      else if (proposal.verdict !== 'ANSWER') { verdict = 'FAIL'; reason = 'proposal_inconsistent'; }
      else if (blocking.length) { verdict = 'FAIL'; reason = 'valid_counterexample'; }
      else { verdict = 'PASS'; reason = 'proposal_consistent_attacks_rejected'; }
      if (!appendEvent(s, 'DECIDE', verifierId,
          { verdict: verdict, reason: reason, proposal_verdict: proposal.verdict,
            attack_verdicts: attackResults.map(function (r) { return r.verdict; }) }))
        return fail(s, 'hash_unavailable_fail_closed');
      s.state = 'DECIDED'; s.verdict = verdict; s.reason = reason;
      return { ok: verdict === 'PASS', verdict: verdict, reason: reason,
        session_id: sessionId, proposal_verdict: proposal.verdict,
        attack_results: attackResults, live_write: false, promotion_eligible: false };
    }

    // Public view: no tokens (never stored), commitments only.
    function getSession(sessionId) {
      var s = sessions[sessionId];
      if (!s) return null;
      return JSON.parse(JSON.stringify(s));
    }
    function listAgents() {
      return Object.keys(agents).sort().map(function (id) {
        return { id: id, role: agents[id].role, commitment: agents[id].commitment };
      });
    }
    return { registerAgent: registerAgent, propose: propose, attack: attack,
      decide: decide, getSession: getSession, listAgents: listAgents,
      verifyChain: function (id) { var s = sessions[id]; return !!s && verifyChain(s); } };
  }

  // --- Deterministic dummy agents (no LLM, no network) ---
  // Dummy adversary: mutate the claimed result deterministically.
  function dummyAttacks(claim) {
    var m = String(claim).match(/^(.*?=\s*)(-?[\d,]+(?:\.\d+)?)\s*$/);
    if (!m) return ['1 + 1 = 3'];
    var n = Number(m[2].replace(/,/g, ''));
    return [m[1] + (n + 1), m[1] + (-n), m[1] + (n * 2 + 1)];
  }
  function makeDummyAgents(council, tokens) {
    var defs = [['dummy-proposer', 'proposer'], ['dummy-verifier', 'verifier'],
      ['dummy-adversary', 'adversary']];
    return defs.map(function (d) {
      return council.registerAgent(d[0], d[1],
        custodyCommitment(d[0], d[1], tokens[d[1]]));
    });
  }
  // Full dummy run: proposer -> adversary mutations -> verifier recompute.
  function runDummyCouncil(claim, tokens) {
    tokens = tokens || { proposer: 'dummy-proposer-token', verifier: 'dummy-verifier-token',
      adversary: 'dummy-adversary-token' };
    var council = createCouncil();
    var regs = makeDummyAgents(council, tokens);
    if (!regs.every(function (r) { return r.ok; }))
      return { verdict: 'FAIL', reason: 'dummy_registration_failed', live_write: false };
    var p = council.propose('dummy-session', 'dummy-proposer', tokens.proposer,
      claim, 'dummy-verifier', 'dummy-adversary');
    if (!p.ok) return { verdict: 'FAIL', reason: p.error, live_write: false };
    var a = council.attack('dummy-session', 'dummy-adversary', tokens.adversary,
      dummyAttacks(claim));
    if (!a.ok) return { verdict: 'FAIL', reason: a.reason || a.error, live_write: false };
    var d = council.decide('dummy-session', 'dummy-verifier', tokens.verifier);
    d.transcript = council.getSession('dummy-session');
    d.chain_valid = council.verifyChain('dummy-session');
    return d;
  }

  var api = { createCouncil: createCouncil, custodyCommitment: custodyCommitment,
    dummyAttacks: dummyAttacks, makeDummyAgents: makeDummyAgents,
    runDummyCouncil: runDummyCouncil, MAX_ATTACKS: MAX_ATTACKS,
    live_write: false, promotion_eligible: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaAdversarialCouncil = api;
})(typeof window !== 'undefined' ? window : globalThis);
