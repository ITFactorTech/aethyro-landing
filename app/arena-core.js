// Aethyro Arena v1 core — deterministic checker. No LLM, no network.
// Verdicts: ANSWER (consistent), REJECT (inconsistent), ABSTAIN (cannot verify).
(function (root) {
  'use strict';
  function sanitize(text) {
    return String(text == null ? '' : text)
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
      .replace(/\+?\d[\d\s().-]{7,}\d/g, function (m) {
        return m.replace(/\D/g, '').length >= 10 ? '[phone]' : m;
      })
      .slice(0, 500);
  }
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function num(s) { var n = Number(String(s).replace(/,/g, '')); return isFinite(n) ? n : null; }
  function close(a, b) { return Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 1e-9); }

  // Supported claim shapes (explicit, bounded):
  //  "12 * 7 = 84"  "12x7=84"  "100 / 4 = 25"  "15% of 200 = 30"
  //  "area 6 by 7 = 42"  "pay 8 hours at 15 = 120"  "speed 120 km in 2 h = 60"
  function parse(text) {
    var t = sanitize(text).trim().toLowerCase();
    var m;
    if ((m = t.match(/^(-?[\d,]+(?:\.\d+)?)\s*%\s*of\s*(-?[\d,]+(?:\.\d+)?)\s*=\s*(-?[\d,]+(?:\.\d+)?)$/)))
      return { kind: 'percent', a: num(m[1]), b: num(m[2]), claimed: num(m[3]), compute: function () { return this.a / 100 * this.b; }, label: m[1] + '% of ' + m[2] };
    if ((m = t.match(/^area\s+(-?[\d,]+(?:\.\d+)?)\s*(?:by|x|\*)\s*(-?[\d,]+(?:\.\d+)?)\s*=\s*(-?[\d,]+(?:\.\d+)?)$/)))
      return { kind: 'area', a: num(m[1]), b: num(m[2]), claimed: num(m[3]), compute: function () { return this.a * this.b; }, label: 'area ' + m[1] + ' by ' + m[2] };
    if ((m = t.match(/^pay\s+(-?[\d,]+(?:\.\d+)?)\s*hours?\s+at\s+\$?(-?[\d,]+(?:\.\d+)?)\s*=\s*\$?(-?[\d,]+(?:\.\d+)?)$/)))
      return { kind: 'pay', a: num(m[1]), b: num(m[2]), claimed: num(m[3]), compute: function () { return this.a * this.b; }, label: 'pay ' + m[1] + ' hours at ' + m[2] };
    if ((m = t.match(/^speed\s+(-?[\d,]+(?:\.\d+)?)\s*(?:km|mi|miles)?\s+in\s+(-?[\d,]+(?:\.\d+)?)\s*h(?:ours?)?\s*=\s*(-?[\d,]+(?:\.\d+)?)$/))) {
      if (num(m[2]) === 0) return null;
      return { kind: 'speed', a: num(m[1]), b: num(m[2]), claimed: num(m[3]), compute: function () { return this.a / this.b; }, label: 'speed ' + m[1] + ' in ' + m[2] + ' h' };
    }
    if ((m = t.match(/^(-?[\d,]+(?:\.\d+)?)\s*([+\-*\/x])\s*(-?[\d,]+(?:\.\d+)?)\s*=\s*(-?[\d,]+(?:\.\d+)?)$/))) {
      var op = m[2] === 'x' ? '*' : m[2];
      if (op === '/' && num(m[3]) === 0) return null;
      return { kind: 'arithmetic', a: num(m[1]), b: num(m[3]), op: op, claimed: num(m[4]),
        compute: function () { return this.op === '+' ? this.a + this.b : this.op === '-' ? this.a - this.b : this.op === '*' ? this.a * this.b : this.a / this.b; },
        label: m[1] + ' ' + op + ' ' + m[3] };
    }
    return null;
  }

  function check(text) {
    var clean = sanitize(text);
    var steps = [{ label: 'Read the challenge', detail: clean || '(empty)' }];
    var p = clean.trim() ? parse(clean) : null;
    if (!p || p.a === null || p.b === null || p.claimed === null) {
      steps.push({ label: 'Parse', detail: 'No supported claim shape found' });
      steps.push({ label: 'Verdict', detail: 'ABSTAIN — cannot verify, so no guess' });
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: steps, receipt: receipt(clean, 'ABSTAIN', 0) };
    }
    var computed = p.compute();
    steps.push({ label: 'Parse', detail: p.kind + ': ' + p.label + ' = ' + p.claimed + ' (claimed)' });
    steps.push({ label: 'Recompute independently', detail: p.label + ' = ' + computed });
    var ok = close(computed, p.claimed);
    var verdict = ok ? 'ANSWER' : 'REJECT';
    steps.push({ label: 'Compare', detail: ok ? 'Claimed matches computed' : 'Claimed ' + p.claimed + ' ≠ computed ' + computed });
    steps.push({ label: 'Verdict', detail: verdict + (ok ? ' — consistent, safe to answer' : ' — inconsistent, trap caught') });
    var score = ok ? 10 : 25; // catching a trap scores more: challenge mode
    return { verdict: verdict, kind: p.kind, claimed: p.claimed, computed: computed,
      confidence: 100, abstainMeter: 0, steps: steps, receipt: receipt(clean, verdict, score) };
  }
  function receipt(clean, verdict, score) {
    return { challenge_hash: hash(clean), verdict: verdict, score: score, live_write: false };
  }
  var api = { check: check, sanitize: sanitize, hash: hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
