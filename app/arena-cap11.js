// Arena capability 11 — integer logarithms (pilot tier).
// Prereg: prereg-2026-12-29-arena-proof-card-cap11-logarithms.md Arm B.
// Scope-locked forms only; everything else delegates to arena-cap10
// unchanged. Exact BigInt recompute (B^Y can exceed 2^53 at scope
// bounds, so float equality is never used). Out-of-scope (base 1,
// ln, decimal claim, X=0) ABSTAINs via delegation.
// No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap10 = null;
  try { if (typeof require !== 'undefined') cap10 = require('./arena-cap10.js'); } catch (e) { cap10 = null; }
  if (!cap10 && root.ArenaCap10) cap10 = root.ArenaCap10;

  var FORMS = [
    { re: /^log base (\d{1,2}) of (\d{1,7}) = (-?\d{1,2})$/ },
    { re: /^log10 (\d{1,7}) = (-?\d{1,2})$/, base10: true },
    { re: /^logarithm base (\d{1,2}) of (\d{1,7}) equals (-?\d{1,2})$/, t1: true },
    { re: /^the logarithm of (\d{1,7}) to base (\d{1,2}) equals (-?\d{1,2})$/, t1: true, swapped: true }
  ];
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var b, x, y;
      if (FORMS[i].base10) { b = 10; x = +m[1]; y = +m[2]; }
      else if (FORMS[i].swapped) { x = +m[1]; b = +m[2]; y = +m[3]; }
      else { b = +m[1]; x = +m[2]; y = +m[3]; }
      if (b < 2 || b > 10) return null;
      if (x < 1 || x > 2000000) return null;
      if (y < -5 || y > 20) return null;
      return { b: b, x: x, y: y };
    }
    return null;
  }
  function consistent(f) {
    if (f.y < 0) return false; // B^Y < 1 <= X in scope
    return BigInt(f.b) ** BigInt(f.y) === BigInt(f.x);
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap10) return cap10.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = consistent(f);
    var verdict = ok ? 'ANSWER' : 'REJECT';
    var detail = 'log base ' + f.b + ' of ' + f.x + ' claimed ' + f.y +
      ' (' + f.b + '^' + f.y + (f.y >= 0 ? ' = ' + (BigInt(f.b) ** BigInt(f.y)).toString() : ' < 1') + ')';
    return { verdict: verdict, kind: 'logarithms', claimed: String(f.y), computed: detail,
      confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Parse', detail: detail },
        { label: 'Recompute exactly', detail: ok ? f.b + '^' + f.y + ' = ' + f.x : f.b + '^' + f.y + ' != ' + f.x },
        { label: 'Verdict', detail: verdict + (ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap11.logarithms', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap11 = api;
})(typeof window !== 'undefined' ? window : globalThis);
