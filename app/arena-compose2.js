// Arena composition depth-2 — chained-result verification (pilot tier).
// Prereg: prereg-2026-12-29-arena-compose2-cap18-logic.md Arm A.
// Stage 1 computes intermediate V; stage 2 consumes V. Consistent iff
// claimed V = true V AND final claim = stage-2 truth from TRUE V.
// Error-propagation trap (wrong V, final correct from wrong V) REJECTs.
// Non-chain text delegates to arena-compose unchanged. live_write=false.
(function (root) {
  'use strict';
  var compose = null;
  try { if (typeof require !== 'undefined') compose = require('./arena-compose.js'); } catch (e) { compose = null; }
  if (!compose && root.ArenaCompose) compose = root.ArenaCompose;

  function abstain() {
    return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
      abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  function parseSet(lit) {
    var inner = lit.slice(1, -1).trim();
    if (inner === '') return new Set();
    var parts = inner.split(',');
    if (parts.length > 10) return null;
    var s = new Set();
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!/^\d+$/.test(p) || Number(p) > 9) return null;
      s.add(Number(p));
    }
    return s;
  }
  // Returns {trueV, claimV, finalOk, detail} or null (out of scope).
  function parse(text) {
    var t = String(text == null ? '' : text).trim();
    var m;
    // Shape E T0/T1: exponent -> fraction addition
    m = t.match(/^chain: (\d+)\^(\d+) = (\d+) then (\d+) \+ (\d+)\/(\d+) = (\d+)\/(\d+)$/) ||
        t.match(/^first (\d+) to the power of (\d+) equals (\d+), then (\d+) plus (\d+)\/(\d+) equals (\d+)\/(\d+)$/);
    if (m) {
      var A = +m[1], B = +m[2], claimV = +m[3], usedV = +m[4], C = +m[5], D = +m[6], E = +m[7], F = +m[8];
      if (A < 2 || A > 9 || B < 2 || B > 6 || C < 1 || C > 12 || D < 2 || D > 12) return null;
      if (claimV > 999999 || usedV > 999999 || E > 9999999 || F < 1 || F > 1000) return null;
      if (usedV !== claimV) return null; // stage 2 must consume claimed V; else out of scope
      var trueV = Math.pow(A, B);
      var tn = trueV * D + C, td = D, g = gcd(tn, td); tn /= g; td /= g;
      return { shape: 'exponent_fraction', trueV: trueV, claimV: claimV,
        finalOk: E * td === tn * F, detail: 'true V=' + trueV + ', true final=' + tn + '/' + td };
    }
    // Shape S T0/T1: cardinality -> exponent
    m = t.match(/^chain: \|(\{[^}]*\})\| = (\d+) then (\d+)\^(\d+) = (\d+)$/) ||
        t.match(/^first the cardinality of (\{[^}]*\}) equals (\d+), then (\d+) to the power of (\d+) equals (\d+)$/);
    if (m) {
      var s = parseSet(m[1]);
      if (!s) return null;
      var cV = +m[2], uV = +m[3], b = +m[4], W = +m[5];
      if (cV > 99 || uV > 99 || b < 2 || b > 4 || W > 999999) return null;
      if (uV !== cV) return null;
      var tV = s.size, trueW = Math.pow(tV, b);
      return { shape: 'cardinality_exponent', trueV: tV, claimV: cV,
        finalOk: W === trueW, detail: 'true V=' + tV + ', true final=' + trueW };
    }
    return null;
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (compose) return compose.check(text);
      return abstain();
    }
    var stage1Ok = f.claimV === f.trueV;
    var verdict = (stage1Ok && f.finalOk) ? 'ANSWER' : 'REJECT';
    var why = verdict === 'ANSWER' ? 'both stages consistent'
      : !stage1Ok ? 'intermediate wrong (error propagation does not rescue the chain)'
      : 'final claim wrong against true intermediate';
    return { verdict: verdict, kind: 'composition_chained_result',
      claimed: 'V=' + f.claimV, computed: f.detail,
      confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Stage 1', detail: 'claimed V=' + f.claimV + ', true V=' + f.trueV + ' — ' + (stage1Ok ? 'consistent' : 'INCONSISTENT') },
        { label: 'Stage 2', detail: f.detail + ' — final ' + (f.finalOk ? 'consistent' : 'INCONSISTENT') },
        { label: 'Verdict', detail: verdict + ' — ' + why }
      ],
      receipt: { verdict: verdict, live_write: false, stage1_ok: stage1Ok, final_ok: f.finalOk } };
  }
  var api = { check: check, parse: parse, family: 'arena.compose2.chained_result', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCompose2 = api;
})(typeof window !== 'undefined' ? window : globalThis);
