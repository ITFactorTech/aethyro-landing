// Arena capability 14 — trigonometry exact values (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap14-trigonometry-build-a-quest-design.md Arm B.
// Scope-locked forms only; everything else delegates to arena-cap13
// unchanged. Exact canonical-token table recompute, no floating point.
// Out-of-scope (non-special angle, radians, decimal/non-canonical claim)
// ABSTAINs via delegation. No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap13 = null;
  try { if (typeof require !== 'undefined') cap13 = require('./arena-cap13.js'); } catch (e) { cap13 = null; }
  if (!cap13 && root.ArenaCap13) cap13 = root.ArenaCap13;

  var ANGLES = [0, 30, 45, 60, 90, 180, 270, 360];
  var TABLE = {
    sin: ['0', '1/2', 'sqrt(2)/2', 'sqrt(3)/2', '1', '0', '-1', '0'],
    cos: ['1', 'sqrt(3)/2', 'sqrt(2)/2', '1/2', '0', '-1', '0', '1'],
    tan: ['0', 'sqrt(3)/3', '1', 'sqrt(3)', 'undefined', '0', 'undefined', '0']
  };
  var CANON = { '0': 1, '1': 1, '-1': 1, '1/2': 1, '-1/2': 1,
    'sqrt(2)/2': 1, '-sqrt(2)/2': 1, 'sqrt(3)/2': 1, '-sqrt(3)/2': 1,
    'sqrt(3)': 1, '-sqrt(3)': 1, 'sqrt(3)/3': 1, '-sqrt(3)/3': 1,
    'undefined': 1 };
  var CLAIM = '(-?(?:\\d+(?:/\\d+)?|sqrt\\([23]\\)(?:/[23])?)|undefined)';
  var FORMS = [
    { re: new RegExp('^(sin|cos|tan)\\((\\d+) degrees\\) = ' + CLAIM + '$') },
    { re: new RegExp('^the (sine|cosine|tangent) of (\\d+) degrees equals ' + CLAIM + '$'), t1: true }
  ];
  var WORD2FN = { sine: 'sin', cosine: 'cos', tangent: 'tan' };
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var fn = FORMS[i].t1 ? WORD2FN[m[1]] : m[1];
      var angle = +m[2], claim = m[3];
      var ai = ANGLES.indexOf(angle);
      if (ai < 0) return null;
      if (!CANON[claim]) return null;
      return { fn: fn, angle: angle, ai: ai, claim: claim };
    }
    return null;
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap13) return cap13.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var truth = TABLE[f.fn][f.ai];
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    var label = f.fn + '(' + f.angle + ' degrees)';
    var detail = label + ' claimed ' + f.claim + ' (exact value ' + truth + ')';
    return { verdict: verdict, kind: 'trigonometry_exact', claimed: f.claim, computed: detail,
      confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Parse', detail: detail },
        { label: 'Recompute exactly', detail: label + ' = ' + truth },
        { label: 'Verdict', detail: verdict + (ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap14.trigonometry_exact', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap14 = api;
})(typeof window !== 'undefined' ? window : globalThis);
