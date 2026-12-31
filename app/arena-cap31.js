// Arena capability 31 — boolean circuits (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap31-boolean-circuits.md
// Six bounded shapes, exact recompute; canonical claim or REJECT.
// Else delegates arena-cap30. live_write=false.
(function (root) {
  'use strict';
  var cap30 = null;
  try { if (typeof require !== 'undefined') cap30 = require('./arena-cap30.js'); } catch (e) { cap30 = null; }
  if (!cap30 && root.ArenaCap30) cap30 = root.ArenaCap30;

  var GATE = { AND: function (a, b) { return a & b; }, OR: function (a, b) { return a | b; },
    XOR: function (a, b) { return a ^ b; }, NAND: function (a, b) { return 1 - (a & b); },
    NOR: function (a, b) { return 1 - (a | b); }, XNOR: function (a, b) { return 1 - (a ^ b); } };

  // Fully-parenthesized expression over A/B/C with NOT/AND/OR/XOR.
  // Returns {ast, leaves, depth} or null when malformed/out of scope.
  function parseExpr(s) {
    var toks = s.match(/\(|\)|NOT|AND|OR|XOR|[ABC]/g);
    if (!toks) return null;
    var rebuilt = toks.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
    if (rebuilt !== s.trim()) return null;
    var pos = 0;
    function parse() {
      var t = toks[pos];
      if (t === 'A' || t === 'B' || t === 'C') { pos++; return { v: t, leaves: 1, depth: 0 }; }
      if (t !== '(') return null;
      pos++;
      if (toks[pos] === 'NOT') {
        pos++;
        var inner = parse();
        if (!inner || toks[pos] !== ')') return null;
        pos++;
        return { not: inner, leaves: inner.leaves, depth: inner.depth + 1 };
      }
      var l = parse();
      if (!l) return null;
      var op = toks[pos];
      if (op !== 'AND' && op !== 'OR' && op !== 'XOR') return null;
      pos++;
      var r = parse();
      if (!r || toks[pos] !== ')') return null;
      pos++;
      return { op: op, l: l, r: r, leaves: l.leaves + r.leaves,
               depth: Math.max(l.depth, r.depth) + 1 };
    }
    var ast = parse();
    if (!ast || pos !== toks.length) return null;
    return ast;
  }
  function evalExpr(e, env) {
    if (e.v) return env[e.v];
    if (e.not) return 1 - evalExpr(e.not, env);
    return GATE[e.op](evalExpr(e.l, env), evalExpr(e.r, env));
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^gate (AND|OR|XOR|NAND|NOR|XNOR) inputs ([01]), ([01]) output equals ([01])$/) ||
        t.match(/^a (AND|OR|XOR|NAND|NOR|XNOR) gate with inputs ([01]), ([01]) outputs ([01])$/);
    if (m) return { kind: 'gate', op: m[1], ins: [+m[2], +m[3]], claim: m[4] };
    m = t.match(/^gate NOT inputs ([01]) output equals ([01])$/) ||
        t.match(/^a NOT gate with input ([01]) outputs ([01])$/);
    if (m) return { kind: 'gate', op: 'NOT', ins: [+m[1]], claim: m[2] };
    m = t.match(/^circuit (.+) with A=([01]), B=([01]), C=([01]) output equals ([01])$/) ||
        t.match(/^the circuit (.+) with A=([01]), B=([01]), C=([01]) outputs ([01])$/);
    if (m) return { kind: 'circuit', expr: parseExpr(m[1]),
      env: { A: +m[2], B: +m[3], C: +m[4] }, claim: m[5] };
    m = t.match(/^half adder inputs A=([01]), B=([01]) sum equals ([01]) carry equals ([01])$/) ||
        t.match(/^a half adder with A=([01]) and B=([01]) gives sum ([01]) and carry ([01])$/);
    if (m) return { kind: 'half', A: +m[1], B: +m[2], claim: m[3] + ',' + m[4] };
    m = t.match(/^full adder inputs A=([01]), B=([01]), Cin=([01]) sum equals ([01]) carry equals ([01])$/);
    if (m) return { kind: 'full', A: +m[1], B: +m[2], Cin: +m[3], claim: m[4] + ',' + m[5] };
    m = t.match(/^a full adder with A=([01]), B=([01]) and carry-in ([01]) gives sum ([01]) and carry-out ([01])$/);
    if (m) return { kind: 'full', A: +m[1], B: +m[2], Cin: +m[3], claim: m[4] + ',' + m[5] };
    m = t.match(/^4-to-1 multiplexer inputs ([01]), ([01]), ([01]), ([01]) select ([0-3]) output equals ([01])$/) ||
        t.match(/^a 4-to-1 multiplexer with inputs ([01]), ([01]), ([01]), ([01]) and select ([0-3]) outputs ([01])$/);
    if (m) return { kind: 'mux', ins: [+m[1], +m[2], +m[3], +m[4]], s: +m[5], claim: m[6] };
    m = t.match(/^expression (.+) equivalent to (.+) = (yes|no)$/) ||
        t.match(/^are (.+) and (.+) equivalent: (yes|no)$/);
    if (m) return { kind: 'equiv', e1: parseExpr(m[1]), e2: parseExpr(m[2]), claim: m[3] };
    return null;
  }

  function solve(f) {
    if (f.kind === 'gate')
      return String(f.op === 'NOT' ? 1 - f.ins[0] : GATE[f.op](f.ins[0], f.ins[1]));
    if (f.kind === 'circuit') {
      if (!f.expr || f.expr.leaves < 2 || f.expr.leaves > 5 || f.expr.depth > 3) return null;
      return String(evalExpr(f.expr, f.env));
    }
    if (f.kind === 'half') return (f.A ^ f.B) + ',' + (f.A & f.B);
    if (f.kind === 'full')
      return (f.A ^ f.B ^ f.Cin) + ',' + ((f.A & f.B) | (f.Cin & (f.A ^ f.B)));
    if (f.kind === 'mux') return String(f.ins[f.s]);
    if (f.kind === 'equiv') {
      if (!f.e1 || !f.e2 || f.e1.depth > 2 || f.e2.depth > 2 ||
          f.e1.leaves > 4 || f.e2.leaves > 4) return null;
      for (var i = 0; i < 8; i++) {
        var env = { A: (i >> 2) & 1, B: (i >> 1) & 1, C: i & 1 };
        if (evalExpr(f.e1, env) !== evalExpr(f.e2, env)) return 'no';
      }
      return 'yes';
    }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap30) return cap30.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'bool_' + f.kind,
      claimed: String(text).trim(), computed: truth, confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (gate/adder/mux/equivalence trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap31.boolean_circuits', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap31 = api;
})(typeof window !== 'undefined' ? window : globalThis);
