// Arena capability 19 — number theory gcd/lcm/primality (pilot tier).
// Prereg: prereg-2026-12-29-arena-compose3-cap19-number-theory.md Arm B.
// Scope-locked forms; else delegates arena-compose3. Exact recompute,
// live_write=false.
(function (root) {
  'use strict';
  var compose3 = null;
  try { if (typeof require !== 'undefined') compose3 = require('./arena-compose3.js'); } catch (e) { compose3 = null; }
  if (!compose3 && root.ArenaCompose3) compose3 = root.ArenaCompose3;
  function gcd(a,b){ return b ? gcd(b, a % b) : a; }
  function isPrime(n){ if (n < 2) return false; for (var d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; }
  function parse(text){
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^gcd\((\d+), (\d+)\) = (\d+)$/) ||
        t.match(/^the greatest common divisor of (\d+) and (\d+) equals (\d+)$/);
    if (m) return { op:'gcd', a:+m[1], b:+m[2], claim:+m[3] };
    m = t.match(/^lcm\((\d+), (\d+)\) = (\d+)$/) ||
        t.match(/^the least common multiple of (\d+) and (\d+) equals (\d+)$/);
    if (m) return { op:'lcm', a:+m[1], b:+m[2], claim:+m[3] };
    m = t.match(/^(\d+) is (prime|composite)$/) ||
        t.match(/^(\d+) is a (prime|composite) number$/);
    if (m) return { op:m[2], n:+m[1] };
    return null;
  }
  function check(text){
    var f = parse(text);
    if (!f || (f.a !== undefined && (f.a < 2 || f.a > 99 || f.b < 2 || f.b > 99 || f.claim < 1 || f.claim > 99999))
        || (f.n !== undefined && (f.n < 2 || f.n > 199))) {
      if (compose3) return compose3.check(text);
      return { verdict:'ABSTAIN', kind:null, claimed:null, computed:null, confidence:0,
        abstainMeter:100, steps:[], receipt:{ verdict:'ABSTAIN', live_write:false } };
    }
    var truth, claimed;
    if (f.op === 'gcd') { truth = gcd(f.a, f.b); claimed = f.claim; }
    else if (f.op === 'lcm') { truth = f.a * f.b / gcd(f.a, f.b); claimed = f.claim; }
    else { truth = isPrime(f.n) ? 'prime' : 'composite'; claimed = f.op; }
    var verdict = truth === claimed ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind:'number_theory', claimed:String(claimed),
      computed:String(truth), confidence:100, abstainMeter:0,
      steps:[ { label:'Recompute', detail:f.op + ' truth = ' + truth + '; claimed ' + claimed },
              { label:'Verdict', detail:verdict + (verdict==='ANSWER' ? ' — consistent' : ' — inconsistent, trap caught') } ],
      receipt:{ verdict:verdict, live_write:false } };
  }
  var api = { check:check, parse:parse, family:'arena.cap19.number_theory', live_write:false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap19 = api;
})(typeof window !== 'undefined' ? window : globalThis);
