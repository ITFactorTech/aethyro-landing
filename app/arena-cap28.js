// Arena capability 28 — formal languages (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap28-formal-languages-ledger-audit.md Arm A.
// Six bounded shapes, exact recompute; claimed result must be
// canonical or REJECT. Else delegates arena-cap27. live_write=false.
(function (root) {
  'use strict';
  var cap27 = null;
  try { if (typeof require !== 'undefined') cap27 = require('./arena-cap27.js'); } catch (e) { cap27 = null; }
  if (!cap27 && root.ArenaCap27) cap27 = root.ArenaCap27;

  var REGEX = { '(ab)*': /^(ab)*$/, 'a*b+': /^a*b+$/, '(a|b)*abb': /^[ab]*abb$/,
    'a(a|b)*b': /^a[ab]*b$/, '(aa|bb)*': /^(aa|bb)*$/, 'b*a': /^b*a$/ };
  var SUBS = ['aa', 'ab', 'ba', 'bb', 'aba', 'bab'];

  // String token: 'empty' or lowercase over alphabet, length in [lo,hi]
  // (empty counts as length 0 and is allowed only when lo === 0).
  function parseStr(s, alphabet, lo, hi) {
    if (s === 'empty') return lo === 0 ? '' : null;
    if (s.length < Math.max(lo, 1) || s.length > hi) return null;
    for (var i = 0; i < s.length; i++)
      if (alphabet.indexOf(s[i]) < 0) return null;
    return s;
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^string (\S+) is in language a\^n b\^n = (yes|no)$/) ||
        t.match(/^the string (\S+) belongs to the language a\^n b\^n: (yes|no)$/);
    if (m) return { kind: 'anbn', w: m[1], claim: m[2] };
    m = t.match(/^(?:the )?string (\S+) is a palindrome(?: = |: )(yes|no)$/);
    if (m) return { kind: 'palindrome', w: m[1], claim: m[2] };
    m = t.match(/^string (\S+) matches regular expression (\S+) = (yes|no)$/) ||
        t.match(/^the string (\S+) matches the regular expression (\S+): (yes|no)$/);
    if (m) return { kind: 'regex', w: m[1], p: m[2], claim: m[3] };
    m = t.match(/^dfa start q0 accept (q0\+q1|q0|q1) transitions (.+?) accepts string (\S+) = (yes|no)$/) ||
        t.match(/^the dfa with start q0 and accept (q0\+q1|q0|q1) and transitions (.+?) accepts the string (\S+): (yes|no)$/);
    if (m) return { kind: 'dfa', accept: m[1], trans: m[2], w: m[3], claim: m[4] };
    m = t.match(/^(?:the )?number of occurrences of (?:the )?substring (\S+) in (?:the )?string (\S+) (?:=|equals) (-?\d+)$/);
    if (m) return { kind: 'substring', p: m[1], w: m[2], claim: m[3] };
    m = t.match(/^reverse of string (\S+) = (\S+)$/) ||
        t.match(/^the reverse of the string (\S+) equals (\S+)$/);
    if (m) return { kind: 'reverse', w: m[1], claim: m[2] };
    return null;
  }

  function solve(f) {
    var w, i;
    if (f.kind === 'anbn') {
      w = parseStr(f.w, 'ab', 0, 12);
      if (w === null) return null;
      var m = w.match(/^(a+)(b+)$/);
      return (m && m[1].length === m[2].length) ? 'yes' : 'no';
    }
    if (f.kind === 'palindrome') {
      w = parseStr(f.w, 'abc', 1, 11);
      if (w === null) return null;
      return w === w.split('').reverse().join('') ? 'yes' : 'no';
    }
    if (f.kind === 'regex') {
      if (!REGEX[f.p]) return null; // pattern outside fixed set: out of scope
      w = parseStr(f.w, 'ab', 0, 10);
      if (w === null) return null;
      return REGEX[f.p].test(w) ? 'yes' : 'no';
    }
    if (f.kind === 'dfa') {
      w = parseStr(f.w, 'ab', 0, 10);
      if (w === null) return null;
      var parts = f.trans.split(', ');
      var keys = ['q0-a', 'q0-b', 'q1-a', 'q1-b'], trans = {};
      if (parts.length !== 4) return null;
      for (i = 0; i < 4; i++) {
        var mm = parts[i].match(/^(q[01]-[ab])-(q[01])$/);
        if (!mm || mm[1] !== keys[i]) return null; // non-canonical order/form
        trans[mm[1]] = mm[2];
      }
      var state = 'q0';
      for (i = 0; i < w.length; i++) state = trans[state + '-' + w[i]];
      return f.accept.split('+').indexOf(state) >= 0 ? 'yes' : 'no';
    }
    if (f.kind === 'substring') {
      if (SUBS.indexOf(f.p) < 0) return null;
      w = parseStr(f.w, 'ab', 2, 12);
      if (w === null) return null;
      var n = 0;
      for (i = 0; i + f.p.length <= w.length; i++)
        if (w.substr(i, f.p.length) === f.p) n++;
      return String(n);
    }
    if (f.kind === 'reverse') {
      w = parseStr(f.w, 'abc', 1, 10);
      var u = parseStr(f.claim, 'abc', 1, 10);
      if (w === null || u === null) return null;
      return w.split('').reverse().join('');
    }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap27) return cap27.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'formal_' + f.kind,
      claimed: String(text).trim(), computed: truth, confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (flipped-yes-no/non-overlapping-count/unreversed trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap28.formal_languages', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap28 = api;
})(typeof window !== 'undefined' ? window : globalThis);
