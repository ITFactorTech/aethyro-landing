// Arena composition depth-4 — nested fork join verification (pilot tier).
// Prereg: prereg-2026-12-29-arena-compose4-cap20-inequalities.md Arm A.
// Inner fork join X feeds outer join with independent branch Y. All five
// stages (V,W,X,Y,J) must be true against TRUE upstream values; error
// propagated correctly through both joins still REJECTs; 4-of-5 right
// still REJECTs. Non-nested delegates to arena-cap19. live_write=false.
(function (root) {
  'use strict';
  var cap19 = null;
  try { if (typeof require !== 'undefined') cap19 = require('./arena-cap19.js'); } catch (e) { cap19 = null; }
  if (!cap19 && root.ArenaCap19) cap19 = root.ArenaCap19;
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
    // Shape N: exponent + fraction-add inner, gcd outer, joins add
    m = t.match(/^nested fork: inner fork: (\d+)\^(\d+) = (\d+); (\d+)\/(\d+) \+ (\d+)\/(\d+) = (\d+)\/(\d+); inner join (\d+) \+ (\d+)\/(\d+) = (\d+)\/(\d+); outer branch: gcd\((\d+), (\d+)\) = (\d+); outer join (\d+)\/(\d+) \+ (\d+) = (\d+)\/(\d+)$/) ||
        t.match(/^nested: inner branch one: (\d+) to the power of (\d+) equals (\d+); inner branch two: (\d+)\/(\d+) plus (\d+)\/(\d+) equals (\d+)\/(\d+); inner joined: (\d+) plus (\d+)\/(\d+) equals (\d+)\/(\d+); outer branch: the greatest common divisor of (\d+) and (\d+) equals (\d+); outer joined: (\d+)\/(\d+) plus (\d+) equals (\d+)\/(\d+)$/);
    if (m) {
      var A=+m[1],B=+m[2],cV=+m[3],C=+m[4],D=+m[5],E=+m[6],F=+m[7],cwn=+m[8],cwd=+m[9],
          uV=+m[10],uwn=+m[11],uwd=+m[12],cxn=+m[13],cxd=+m[14],a=+m[15],b=+m[16],cY=+m[17],
          uxn=+m[18],uxd=+m[19],uY=+m[20],jn=+m[21],jd=+m[22];
      if (A<2||A>9||B<2||B>5||C<1||C>12||E<1||E>12||D<2||D>12||F<2||F>12) return null;
      if (a<2||a>99||b<2||b>99) return null;
      if (cV>999999||cY>999999||cwn>99999999||cxn>99999999||jn>99999999) return null;
      if (cwd<1||cwd>1000||cxd<1||cxd>1000||jd<1||jd>1000) return null;
      if (uV!==cV||uwn!==cwn||uwd!==cwd) return null; // inner join consumes claimed branches
      if (uxn!==cxn||uxd!==cxd||uY!==cY) return null; // outer join consumes claimed X,Y
      var trueV=Math.pow(A,B), wn=C*F+E*D, wd=D*F, g=gcd(wn,wd); wn/=g; wd/=g;
      var txn=trueV*wd+wn, txd=wd; g=gcd(txn,txd); txn/=g; txd/=g;
      var trueY=gcd(a,b);
      var tjn=txn+trueY*txd, tjd=txd; g=gcd(tjn,tjd); tjn/=g; tjd/=g;
      return { shape:'exponent_fraction_gcd_nested',
        stages:[cV===trueV, cwn*wd===wn*cwd, cxn*txd===txn*cxd, cY===trueY, jn*tjd===tjn*jd],
        detail:'true V='+trueV+', W='+wn+'/'+wd+', X='+txn+'/'+txd+', Y='+trueY+', J='+tjn+'/'+tjd };
    }
    // Shape M: cardinality + exponent inner multiply, lcm outer, join add
    m = t.match(/^nested fork: inner fork: \|(\{[^}]*\})\| = (\d+); (\d+)\^(\d+) = (\d+); inner join (\d+) \* (\d+) = (\d+); outer branch: lcm\((\d+), (\d+)\) = (\d+); outer join (\d+) \+ (\d+) = (\d+)$/) ||
        t.match(/^nested: inner branch one: the cardinality of (\{[^}]*\}) equals (\d+); inner branch two: (\d+) to the power of (\d+) equals (\d+); inner joined: (\d+) times (\d+) equals (\d+); outer branch: the least common multiple of (\d+) and (\d+) equals (\d+); outer joined: (\d+) plus (\d+) equals (\d+)$/);
    if (m) {
      var s=parseSet(m[1]); if (!s) return null;
      var cV2=+m[2],A2=+m[3],B2=+m[4],cW=+m[5],uV2=+m[6],uW=+m[7],cX=+m[8],
          a2=+m[9],b2=+m[10],cY2=+m[11],uX=+m[12],uY2=+m[13],J=+m[14];
      if (cV2>99||A2<2||A2>9||B2<2||B2>4||a2<2||a2>30||b2<2||b2>30) return null;
      if (cW>99999999||cX>99999999||cY2>99999999||J>99999999) return null;
      if (uV2!==cV2||uW!==cW) return null;
      if (uX!==cX||uY2!==cY2) return null;
      var trueV2=s.size, trueW=Math.pow(A2,B2), trueX=trueV2*trueW, trueY2=a2*b2/gcd(a2,b2);
      return { shape:'cardinality_exponent_lcm_nested',
        stages:[cV2===trueV2, cW===trueW, cX===trueX, cY2===trueY2, J===trueX+trueY2],
        detail:'true V='+trueV2+', W='+trueW+', X='+trueX+', Y='+trueY2+', J='+(trueX+trueY2) };
    }
    return null;
  }
  var NAMES=['inner branch one','inner branch two','inner join','outer branch','outer join'];
  function check(text) {
    var f = parse(text);
    if (!f) { if (cap19) return cap19.check(text); return abstain(); }
    var allOk = f.stages.every(function (x) { return x; });
    var verdict = allOk ? 'ANSWER' : 'REJECT';
    var bad = NAMES.filter(function (_, i) { return !f.stages[i]; });
    return { verdict: verdict, kind: 'composition_nested_fork_join',
      claimed: f.shape, computed: f.detail, confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Stages', detail: f.detail + ' — ' + NAMES.map(function (n, i) {
            return n + ' ' + (f.stages[i] ? 'consistent' : 'INCONSISTENT'); }).join(', ') },
        { label: 'Verdict', detail: verdict + (allOk ? ' — all five stages consistent'
            : ' — ' + bad.join('; ') + ' wrong (no majority vote, propagation does not rescue)') }
      ],
      receipt: { verdict: verdict, live_write: false, stages_ok: f.stages } };
  }
  var api = { check: check, parse: parse, family: 'arena.compose4.nested_fork_join', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCompose4 = api;
})(typeof window !== 'undefined' ? window : globalThis);
