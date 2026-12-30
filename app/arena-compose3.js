// Arena composition depth-3 — branching join verification (pilot tier).
// Prereg: prereg-2026-12-29-arena-compose3-cap19-number-theory.md Arm A.
// Two independent branches V,W then join consumes both. Consistent iff
// claimed V,W both true AND join = truth from TRUE branches. Branch
// error-propagation (join correct from wrong branch) REJECTs; 2-of-3
// right still REJECTs. Non-fork delegates to arena-cap18. live_write=false.
(function (root) {
  'use strict';
  var cap18 = null;
  try { if (typeof require !== 'undefined') cap18 = require('./arena-cap18.js'); } catch (e) { cap18 = null; }
  if (!cap18 && root.ArenaCap18) cap18 = root.ArenaCap18;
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
  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    // Shape F: exponent + fraction-add -> join add
    m = t.match(/^fork: (\d+)\^(\d+) = (\d+); (\d+)\/(\d+) \+ (\d+)\/(\d+) = (\d+)\/(\d+); join (\d+) \+ (\d+)\/(\d+) = (\d+)\/(\d+)$/) ||
        t.match(/^branch one: (\d+) to the power of (\d+) equals (\d+); branch two: (\d+)\/(\d+) plus (\d+)\/(\d+) equals (\d+)\/(\d+); joined: (\d+) plus (\d+)\/(\d+) equals (\d+)\/(\d+)$/);
    if (m) {
      var A=+m[1],B=+m[2],cV=+m[3],C=+m[4],D=+m[5],E=+m[6],F=+m[7],cwn=+m[8],cwd=+m[9],
          uV=+m[10],uwn=+m[11],uwd=+m[12],jn=+m[13],jd=+m[14];
      if (A<2||A>9||B<2||B>5||C<1||C>12||E<1||E>12||D<2||D>12||F<2||F>12) return null;
      if (cV>999999||cwn>9999999||cwd<1||cwd>1000||jn>9999999||jd<1||jd>1000) return null;
      if (uV!==cV||uwn!==cwn||uwd!==cwd) return null; // join must consume claimed branches
      var trueV=Math.pow(A,B), wn=C*F+E*D, wd=D*F, g=gcd(wn,wd); wn/=g; wd/=g;
      var tjn=trueV*wd+wn, tjd=wd; g=gcd(tjn,tjd); tjn/=g; tjd/=g;
      return { shape:'exponent_fraction_join', vOk:cV===trueV, wOk:cwn*wd===wn*cwd,
        joinOk:jn*tjd===tjn*jd,
        detail:'true V='+trueV+', true W='+wn+'/'+wd+', true join='+tjn+'/'+tjd };
    }
    // Shape G: cardinality + exponent -> join multiply
    m = t.match(/^fork: \|(\{[^}]*\})\| = (\d+); (\d+)\^(\d+) = (\d+); join (\d+) \* (\d+) = (\d+)$/) ||
        t.match(/^branch one: the cardinality of (\{[^}]*\}) equals (\d+); branch two: (\d+) to the power of (\d+) equals (\d+); joined: (\d+) times (\d+) equals (\d+)$/);
    if (m) {
      var s=parseSet(m[1]); if (!s) return null;
      var cV2=+m[2],A2=+m[3],B2=+m[4],cW=+m[5],uV2=+m[6],uW=+m[7],J=+m[8];
      if (cV2>99||A2<2||A2>9||B2<2||B2>4||cW>9999999||J>9999999) return null;
      if (uV2!==cV2||uW!==cW) return null;
      var trueV2=s.size, trueW=Math.pow(A2,B2);
      return { shape:'cardinality_exponent_join', vOk:cV2===trueV2, wOk:cW===trueW,
        joinOk:J===trueV2*trueW,
        detail:'true V='+trueV2+', true W='+trueW+', true join='+(trueV2*trueW) };
    }
    return null;
  }
  function check(text) {
    var f = parse(text);
    if (!f) { if (cap18) return cap18.check(text); return abstain(); }
    var verdict = (f.vOk && f.wOk && f.joinOk) ? 'ANSWER' : 'REJECT';
    var bad = [];
    if (!f.vOk) bad.push('branch one wrong');
    if (!f.wOk) bad.push('branch two wrong');
    if (!f.joinOk) bad.push('join wrong against true branches');
    return { verdict: verdict, kind: 'composition_branching_join',
      claimed: f.shape, computed: f.detail, confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Branches', detail: f.detail + ' — V ' + (f.vOk?'consistent':'INCONSISTENT') + ', W ' + (f.wOk?'consistent':'INCONSISTENT') },
        { label: 'Join', detail: f.joinOk ? 'consistent with true branches' : 'INCONSISTENT with true branches' },
        { label: 'Verdict', detail: verdict + (verdict==='ANSWER' ? ' — all three stages consistent' : ' — ' + bad.join('; ') + ' (no majority vote, propagation does not rescue)') }
      ],
      receipt: { verdict: verdict, live_write: false, v_ok: f.vOk, w_ok: f.wOk, join_ok: f.joinOk } };
  }
  var api = { check: check, parse: parse, family: 'arena.compose3.branching_join', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCompose3 = api;
})(typeof window !== 'undefined' ? window : globalThis);
