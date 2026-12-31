// Arena capability 36 — information theory (pilot).
// Prereg: prereg-2026-12-29-arena-cap36-information-theory.md
// Seven bounded dyadic shapes, exact rational recompute;
// canonical claim or REJECT. Else delegates arena-cap35.
// live_write=false.
(function (root) {
  'use strict';
  var cap35 = null;
  try { if (typeof require !== 'undefined') cap35 = require('./arena-cap35.js'); } catch (e) { cap35 = null; }
  if (!cap35 && root.ArenaCap35) cap35 = root.ArenaCap35;

  var NONCANON = '__noncanonical__';
  function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
  function rat(n, d) { d = d || 1; if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1; return [n / g, d / g]; }
  function add(x, y) { return rat(x[0] * y[1] + y[0] * x[1], x[1] * y[1]); }
  function sub(x, y) { return rat(x[0] * y[1] - y[0] * x[1], x[1] * y[1]); }
  function mul(x, y) { return rat(x[0] * y[0], x[1] * y[1]); }
  function fmt(x) { return x[1] === 1 ? String(x[0]) : x[0] + '/' + x[1]; }
  function isPow2(n) { return n > 0 && (n & (n - 1)) === 0; }
  function log2i(n) { var k = 0; while ((1 << k) < n) k++; return k; }

  // Probability token -> exponent a (p = 2^-a), 0 for p=0 sentinel
  // handled by caller via allowZero; null if out of scope.
  // Canonical forms only: '1', '0', '1/<pow2<=16>'.
  function probExp(tok, allowZero) {
    if (tok === '1') return 0;
    if (tok === '0') return allowZero ? -1 : null;
    var m = tok.match(/^1\/(\d+)$/);
    if (!m) return null;
    var d = parseInt(m[1], 10);
    if (String(d) !== m[1] || !isPow2(d) || d < 2 || d > 16) return null;
    return log2i(d);
  }
  function parseProbs(s, allowZero) {
    var toks = s.split(', '), exps = [], i, a;
    for (i = 0; i < toks.length; i++) {
      a = probExp(toks[i], allowZero);
      if (a === null) return null;
      exps.push(a);
    }
    return exps;
  }
  function sumIsOne(exps) {
    var s = rat(0), i;
    for (i = 0; i < exps.length; i++)
      if (exps[i] >= 0) s = add(s, rat(1, 1 << exps[i]));
    return s[0] === 1 && s[1] === 1;
  }
  function entropy(exps) {
    var s = rat(0), i;
    for (i = 0; i < exps.length; i++)
      if (exps[i] > 0) s = add(s, rat(exps[i], 1 << exps[i]));
    return s;
  }
  function parseLens(s) {
    var toks = s.split(', '), lens = [], i;
    for (i = 0; i < toks.length; i++) {
      if (!/^[1-5]$/.test(toks[i])) return null;
      lens.push(parseInt(toks[i], 10));
    }
    return lens;
  }
  function canonClaim(c) {
    var m = c.match(/^(-?)(\d+)(?:\/(\d+))?$/);
    if (!m) return false;
    if (m[2].length > 1 && m[2].charAt(0) === '0') return false;
    if (m[1] === '-' && m[2] === '0') return false;
    if (m[3] !== undefined) {
      var d = parseInt(m[3], 10);
      if (m[3].length > 1 && m[3].charAt(0) === '0') return false;
      if (d <= 1 || gcd(parseInt(m[2], 10), d) !== 1) return false;
    }
    return true;
  }

  var P = '([0-9]+(?:\\/[0-9]+)?(?:, [0-9]+(?:\\/[0-9]+)?)*)';
  var C = '(-?[0-9]+(?:\\/[0-9]+)?)';
  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(new RegExp('^entropy of distribution \\(' + P + '\\) = ' + C + ' bits$')) ||
        t.match(new RegExp('^the entropy of the distribution \\(' + P + '\\) equals ' + C + ' bits$'));
    if (m) return { kind: 'entropy', probs: m[1], claim: m[2] };
    m = t.match(new RegExp('^self-information of event with probability ([0-9]+(?:\\/[0-9]+)?) = ' + C + ' bits$')) ||
        t.match(new RegExp('^the self-information of an event with probability ([0-9]+(?:\\/[0-9]+)?) equals ' + C + ' bits$'));
    if (m) return { kind: 'selfinfo', prob: m[1], claim: m[2] };
    m = t.match(new RegExp('^KL divergence from P=\\(' + P + '\\) to Q=\\(' + P + '\\) = ' + C + ' bits$')) ||
        t.match(new RegExp('^the KL divergence from P=\\(' + P + '\\) to Q=\\(' + P + '\\) equals ' + C + ' bits$'));
    if (m) return { kind: 'kl', probs: m[1], probs2: m[2], claim: m[3] };
    m = t.match(new RegExp('^conditional entropy H\\(Y\\|X\\) for joint distribution \\(\\(' + P + '\\), \\(' + P + '\\)\\) = ' + C + ' bits$')) ||
        t.match(new RegExp('^the conditional entropy H\\(Y\\|X\\) for the joint distribution \\(\\(' + P + '\\), \\(' + P + '\\)\\) equals ' + C + ' bits$'));
    if (m) return { kind: 'condent', row1: m[1], row2: m[2], claim: m[3] };
    m = t.match(new RegExp('^Kraft sum for code lengths \\(([0-9]+(?:, [0-9]+)*)\\) = ' + C + '$')) ||
        t.match(new RegExp('^the Kraft sum for code lengths \\(([0-9]+(?:, [0-9]+)*)\\) equals ' + C + '$'));
    if (m) return { kind: 'kraft', lens: m[1], claim: m[2] };
    m = t.match(new RegExp('^average code length for probabilities \\(' + P + '\\) and lengths \\(([0-9]+(?:, [0-9]+)*)\\) = ' + C + ' bits$')) ||
        t.match(new RegExp('^the average code length for probabilities \\(' + P + '\\) and lengths \\(([0-9]+(?:, [0-9]+)*)\\) equals ' + C + ' bits$'));
    if (m) return { kind: 'avglen', probs: m[1], lens: m[2], claim: m[3] };
    m = t.match(new RegExp('^capacity of binary erasure channel with erasure probability ([0-9]+(?:\\/[0-9]+)?) = ' + C + ' bits per use$')) ||
        t.match(new RegExp('^the capacity of a binary erasure channel with erasure probability ([0-9]+(?:\\/[0-9]+)?) equals ' + C + ' bits per use$'));
    if (m) return { kind: 'bec', prob: m[1], claim: m[2] };
    return null;
  }

  // Returns truth string, NONCANON, or null (out of scope -> delegate).
  function solve(f) {
    var exps, exps2, lens, i, s;
    if (f.kind === 'entropy') {
      exps = parseProbs(f.probs, false);
      if (!exps || exps.length < 2 || exps.length > 4 || !sumIsOne(exps)) return null;
      return canonClaim(f.claim) ? fmt(entropy(exps)) : NONCANON;
    }
    if (f.kind === 'selfinfo') {
      var a = probExp(f.prob, false);
      if (a === null) {
        // 1/32, 1/64 in scope for k<=6 even though den>16.
        var m = f.prob.match(/^1\/(32|64)$/);
        if (!m) return null;
        a = log2i(parseInt(m[1], 10));
      }
      if (a > 6) return null;
      return canonClaim(f.claim) ? String(a) : NONCANON;
    }
    if (f.kind === 'kl') {
      exps = parseProbs(f.probs, false); exps2 = parseProbs(f.probs2, false);
      if (!exps || !exps2 || exps.length !== exps2.length ||
          exps.length < 2 || exps.length > 3 ||
          !sumIsOne(exps) || !sumIsOne(exps2)) return null;
      s = rat(0);
      for (i = 0; i < exps.length; i++)
        s = add(s, mul(rat(1, 1 << exps[i]), rat(exps2[i] - exps[i])));
      return canonClaim(f.claim) ? fmt(s) : NONCANON;
    }
    if (f.kind === 'condent') {
      var r1 = parseProbs(f.row1, true), r2 = parseProbs(f.row2, true);
      if (!r1 || !r2 || r1.length !== 2 || r2.length !== 2) return null;
      var all = r1.concat(r2);
      if (!sumIsOne(all)) return null;
      // Row sums must be dyadic probabilities > 0.
      var rows = [r1, r2], rowExps = [];
      for (i = 0; i < 2; i++) {
        var rs = rat(0), j;
        for (j = 0; j < 2; j++)
          if (rows[i][j] >= 0) rs = add(rs, rat(1, 1 << rows[i][j]));
        if (rs[0] !== 1 || !isPow2(rs[1])) return null;
        rowExps.push(log2i(rs[1]));
      }
      s = sub(entropy(all), entropy(rowExps));
      return canonClaim(f.claim) ? fmt(s) : NONCANON;
    }
    if (f.kind === 'kraft') {
      lens = parseLens(f.lens);
      if (!lens || lens.length < 2 || lens.length > 5) return null;
      s = rat(0);
      for (i = 0; i < lens.length; i++) s = add(s, rat(1, 1 << lens[i]));
      return canonClaim(f.claim) ? fmt(s) : NONCANON;
    }
    if (f.kind === 'avglen') {
      exps = parseProbs(f.probs, false); lens = parseLens(f.lens);
      if (!exps || !lens || exps.length !== lens.length ||
          exps.length < 2 || exps.length > 4 || !sumIsOne(exps)) return null;
      s = rat(0);
      for (i = 0; i < exps.length; i++)
        s = add(s, mul(rat(lens[i]), rat(1, 1 << exps[i])));
      return canonClaim(f.claim) ? fmt(s) : NONCANON;
    }
    if (f.kind === 'bec') {
      var e = probExp(f.prob, true);
      if (e === null) return null;
      s = e === -1 ? rat(1) : sub(rat(1), rat(1, 1 << e));
      return canonClaim(f.claim) ? fmt(s) : NONCANON;
    }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap35) return cap35.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'infotheory_' + f.kind,
      claimed: String(text).trim(),
      computed: truth === NONCANON ? 'non-canonical numeral' : truth,
      confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth === NONCANON
                   ? 'non-canonical numeral' : truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (entropy/KL/Kraft trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap36.information_theory', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap36 = api;
})(typeof window !== 'undefined' ? window : globalThis);
