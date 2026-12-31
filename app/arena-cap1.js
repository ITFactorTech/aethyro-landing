// Arena capability 1 — two-step sequential percent adjustment verification.
// Pilot-tier candidate per prereg-2026-12-29-arena-first-capability.md.
// Scope-locked forms only; everything else delegates to arena-core unchanged.
// No LLM, no network, live_write=false. No capability claimed by this code;
// claim lives only in the ledger record after fresh evaluation.
(function (root) {
  'use strict';
  var core = null;
  try { if (typeof require !== 'undefined') core = require('./arena-core.js'); } catch (e) { core = null; }
  if (!core && root.ArenaCore) core = root.ArenaCore;

  var NUM = '(-?[\\d,]+(?:\\.\\d+)?)';
  var FORMS = [
    { re: new RegExp('^start\\s+' + NUM + ',\\s*' + NUM + '%\\s*(off|increase),\\s*then\\s*' + NUM + '%\\s*(off|increase)\\s*=\\s*\\$?' + NUM + '$'),
      pick: function (m) { return { S: m[1], p1: m[2], s1: m[3] === 'off' ? -1 : 1, p2: m[4], s2: m[5] === 'off' ? -1 : 1, claimed: m[6] }; } },
    { re: new RegExp('^price\\s+\\$?' + NUM + '\\s+discounted\\s+' + NUM + '%\\s+then\\s+taxed\\s+' + NUM + '%\\s*=\\s*\\$?' + NUM + '$'),
      pick: function (m) { return { S: m[1], p1: m[2], s1: -1, p2: m[3], s2: 1, claimed: m[4] }; } },
    { re: new RegExp('^\\$?' + NUM + '\\s+marked\\s+up\\s+' + NUM + '%\\s+then\\s+discounted\\s+' + NUM + '%\\s*=\\s*\\$?' + NUM + '$'),
      pick: function (m) { return { S: m[1], p1: m[2], s1: 1, p2: m[3], s2: -1, claimed: m[4] }; } }
  ];
  function num(s) { var n = Number(String(s).replace(/,/g, '')); return isFinite(n) ? n : null; }

  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re);
      if (!m) continue;
      var f = FORMS[i].pick(m);
      f.S = num(f.S); f.p1 = num(f.p1); f.p2 = num(f.p2); f.claimed = num(f.claimed);
      if (f.S === null || f.p1 === null || f.p2 === null || f.claimed === null) return null;
      // Scope lock: ranges preregistered; outside => ABSTAIN, never guess.
      if (f.S < 10 || f.S > 500 || f.p1 < 1 || f.p1 > 60 || f.p2 < 1 || f.p2 > 60) return null;
      return f;
    }
    return null;
  }
  function check(text) {
    var f = parse(text);
    if (!f) { // out of scope: delegate (core shapes still work, else ABSTAIN)
      if (core) return core.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null,
        confidence: 0, abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var computed = f.S * (1 + f.s1 * f.p1 / 100) * (1 + f.s2 * f.p2 / 100);
    var ok = Math.abs(f.claimed - computed) <= 0.01;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'two_step_percent', claimed: f.claimed,
      computed: Math.round(computed * 100) / 100, confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Parse', detail: 'two-step percent: start ' + f.S + ', ' + (f.s1 < 0 ? '-' : '+') + f.p1 + '%, then ' + (f.s2 < 0 ? '-' : '+') + f.p2 + '%' },
        { label: 'Recompute independently', detail: f.S + ' x ' + (1 + f.s1 * f.p1 / 100) + ' x ' + (1 + f.s2 * f.p2 / 100) + ' = ' + (Math.round(computed * 100) / 100) },
        { label: 'Verdict', detail: verdict + (ok ? ' — consistent (sequential, not additive)' : ' — inconsistent, trap caught') }
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap1.two_step_percent', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap1 = api;
})(typeof window !== 'undefined' ? window : globalThis);
