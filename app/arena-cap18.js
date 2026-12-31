// Arena capability 18 — propositional logic truth evaluation (pilot tier).
// Prereg: prereg-2026-12-29-arena-compose2-cap18-logic.md Arm B.
// Scope-locked forms only; everything else delegates to arena-compose2
// unchanged. Exact truth-table recompute. T0 uses symbolic &&/|| because
// ' AND ' is the depth-1 bundle separator. No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var compose2 = null;
  try { if (typeof require !== 'undefined') compose2 = require('./arena-compose2.js'); } catch (e) { compose2 = null; }
  if (!compose2 && root.ArenaCompose2) compose2 = root.ArenaCompose2;

  var OPS = {
    '&&': function (p, q) { return p && q; },
    '||': function (p, q) { return p || q; },
    '->': function (p, q) { return !p || q; },
    '<->': function (p, q) { return p === q; },
    '^': function (p, q) { return p !== q; }
  };
  var WORDS = { 'and': '&&', 'or': '||', 'implies': '->',
    'if and only if': '<->', 'exclusive or': '^' };
  function parse(text) {
    var t = String(text == null ? '' : text).trim();
    var m = t.match(/^p=(true|false), q=(true|false): p (&&|\|\||->|<->|\^) q = (true|false)$/);
    if (m) return { p: m[1] === 'true', q: m[2] === 'true', op: m[3], claim: m[4] === 'true' };
    m = t.match(/^p=(true|false): not p = (true|false)$/);
    if (m) return { p: m[1] === 'true', q: null, op: 'not', claim: m[2] === 'true' };
    m = t.match(/^p is (true|false) and q is (true|false), so p (if and only if|exclusive or|implies|and|or) q is (true|false)$/);
    if (m) return { p: m[1] === 'true', q: m[2] === 'true', op: WORDS[m[3]], claim: m[4] === 'true' };
    m = t.match(/^p is (true|false), so not p is (true|false)$/);
    if (m) return { p: m[1] === 'true', q: null, op: 'not', claim: m[2] === 'true' };
    return null;
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (compose2) return compose2.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var truth = f.op === 'not' ? !f.p : OPS[f.op](f.p, f.q);
    var verdict = truth === f.claim ? 'ANSWER' : 'REJECT';
    var expr = f.op === 'not' ? 'not p' : 'p ' + f.op + ' q';
    return { verdict: verdict, kind: 'propositional_logic',
      claimed: String(f.claim), computed: String(truth), confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Assignments', detail: 'p=' + f.p + (f.q === null ? '' : ', q=' + f.q) },
        { label: 'Truth table', detail: expr + ' = ' + truth + '; claimed ' + f.claim },
        { label: 'Verdict', detail: verdict + (verdict === 'ANSWER' ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap18.logic', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap18 = api;
})(typeof window !== 'undefined' ? window : globalThis);
