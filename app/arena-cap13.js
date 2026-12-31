// Arena capability 13 — matrices (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap13-matrices-challenge-design.md Arm B.
// Scope-locked forms only; everything else delegates to arena-cap12
// unchanged. Exact integer recompute. Out-of-scope (3x3, entry outside
// [-9,9], row/column outside {1,2}, decimal) ABSTAINs via delegation.
// No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap12 = null;
  try { if (typeof require !== 'undefined') cap12 = require('./arena-cap12.js'); } catch (e) { cap12 = null; }
  if (!cap12 && root.ArenaCap12) cap12 = root.ArenaCap12;

  var M = '\\[\\[(-?\\d{1,2}), (-?\\d{1,2})\\], \\[(-?\\d{1,2}), (-?\\d{1,2})\\]\\]';
  var FORMS = [
    { re: new RegExp('^det' + M + ' = (-?\\d{1,4})$'), kind: 'determinant' },
    { re: new RegExp('^' + M + ' \\+ ' + M + ' entry \\((\\d), (\\d)\\) = (-?\\d{1,4})$'), kind: 'sum' },
    { re: new RegExp('^' + M + ' \\* ' + M + ' entry \\((\\d), (\\d)\\) = (-?\\d{1,4})$'), kind: 'product' },
    { re: new RegExp('^the determinant of ' + M + ' equals (-?\\d{1,4})$'), kind: 'determinant', t1: true },
    { re: new RegExp('^the sum of ' + M + ' and ' + M + ' at row (\\d) column (\\d) equals (-?\\d{1,4})$'), kind: 'sum', t1: true },
    { re: new RegExp('^the product of ' + M + ' and ' + M + ' at row (\\d) column (\\d) equals (-?\\d{1,4})$'), kind: 'product', t1: true }
  ];
  function mat(m, o) { return [[+m[o], +m[o + 1]], [+m[o + 2], +m[o + 3]]]; }
  function inScope(A) {
    for (var r = 0; r < 2; r++) for (var c = 0; c < 2; c++)
      if (A[r][c] < -9 || A[r][c] > 9) return false;
    return true;
  }
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var kind = FORMS[i].kind, A = mat(m, 1), B = null, row = 1, col = 1, claim;
      if (kind === 'determinant') { claim = +m[5]; }
      else { B = mat(m, 5); row = +m[9]; col = +m[10]; claim = +m[11]; }
      if (!inScope(A) || (B && !inScope(B))) return null;
      if (row < 1 || row > 2 || col < 1 || col > 2) return null;
      if (claim < -1000 || claim > 1000) return null;
      return { kind: kind, A: A, B: B, row: row, col: col, claim: claim };
    }
    return null;
  }
  function trueValue(f) {
    if (f.kind === 'determinant') return f.A[0][0] * f.A[1][1] - f.A[0][1] * f.A[1][0];
    if (f.kind === 'sum') return f.A[f.row - 1][f.col - 1] + f.B[f.row - 1][f.col - 1];
    return f.A[f.row - 1][0] * f.B[0][f.col - 1] + f.A[f.row - 1][1] * f.B[1][f.col - 1];
  }
  function fmt(Mx) { return '[[' + Mx[0][0] + ', ' + Mx[0][1] + '], [' + Mx[1][0] + ', ' + Mx[1][1] + ']]'; }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap12) return cap12.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var truth = trueValue(f);
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    var label = f.kind === 'determinant' ? 'det' + fmt(f.A)
      : fmt(f.A) + (f.kind === 'sum' ? ' + ' : ' * ') + fmt(f.B) + ' entry (' + f.row + ', ' + f.col + ')';
    var detail = label + ' claimed ' + f.claim + ' (exact value ' + truth + ')';
    return { verdict: verdict, kind: 'matrices', claimed: f.claim, computed: detail,
      confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Parse', detail: detail },
        { label: 'Recompute exactly', detail: label + ' = ' + truth },
        { label: 'Verdict', detail: verdict + (ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap13.matrices', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap13 = api;
})(typeof window !== 'undefined' ? window : globalThis);
