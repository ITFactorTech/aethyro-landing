// Arena composition depth-5 — double-nested fork join verification (pilot).
// Prereg: prereg-2026-12-29-arena-compose5-cap21-modular.md Arm A.
// Inner join X -> middle join M (with Y) -> outer join J (with Z). All
// seven stages must be true against TRUE upstream values; error propagated
// correctly through all three joins still REJECTs; 6-of-7 still REJECTs.
// Non-double-nested delegates to arena-cap20. live_write=false.
(function (root) {
  'use strict';
  var cap20 = null;
  try { if (typeof require !== 'undefined') cap20 = require('./arena-cap20.js'); } catch (e) { cap20 = null; }
  if (!cap20 && root.ArenaCap20) cap20 = root.ArenaCap20;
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
    m = t.match(/^double nested fork: inner fork: (\d+)\^(\d+) = (\d+); (\d+)\/(\d+) \+ (\d+)\/(\d+) = (\d+)\/(\d+); inner join (\d+) \+ (\d+)\/(\d+) = (\d+)\/(\d+); middle branch: gcd\((\d+), (\d+)\) = (\d+); middle join (\d+)\/(\d+) \+ (\d+) = (\d+)\/(\d+); outer branch: lcm\((\d+), (\d+)\) = (\d+); outer join (\d+)\/(\d+) \+ (\d+) = (\d+)\/(\d+)$/) ||
        t.match(/^double nested: inner branch one: (\d+) to the power of (\d+) equals (\d+); inner branch two: (\d+)\/(\d+) plus (\d+)\/(\d+) equals (\d+)\/(\d+); inner joined: (\d+) plus (\d+)\/(\d+) equals (\d+)\/(\d+); middle branch: the greatest common divisor of (\d+) and (\d+) equals (\d+); middle joined: (\d+)\/(\d+) plus (\d+) equals (\d+)\/(\d+); outer branch: the least common multiple of (\d+) and (\d+) equals (\d+); outer joined: (\d+)\/(\d+) plus (\d+) equals (\d+)\/(\d+)$/);
    if (m) {
      var A=+m[1],B=+m[2],cV=+m[3],C=+m[4],D=+m[5],E=+m[6],F=+m[7],cwn=+m[8],cwd=+m[9],
          uV=+m[10],uwn=+m[11],uwd=+m[12],cxn=+m[13],cxd=+m[14],a=+m[15],b=+m[16],cY=+m[17],
          uxn=+m[18],uxd=+m[19],uY=+m[20],cmn=+m[21],cmd=+m[22],c=+m[23],d=+m[24],cZ=+m[25],
          umn=+m[26],umd=+m[27],uZ=+m[28],jn=+m[29],jd=+m[30];
      if (A<2||A>9||B<2||B>5||C<1||C>12||E<1||E>12||D<2||D>12||F<2||F>12) return null;
      if (a<2||a>99||b<2||b>99||c<2||c>30||d<2||d>30) return null;
      if (cV>999999||cY>999999||cZ>999999) return null;
      if (cwn>99999999||cxn>99999999||cmn>99999999||jn>99999999) return null;
      if (cwd<1||cwd>1000||cxd<1||cxd>1000||cmd<1||cmd>1000||jd<1||jd>1000) return null;
      if (uV!==cV||uwn!==cwn||uwd!==cwd) return null;
      if (uxn!==cxn||uxd!==cxd||uY!==cY) return null;
      if (umn!==cmn||umd!==cmd||uZ!==cZ) return null;
      var trueV=Math.pow(A,B), wn=C*F+E*D, wd=D*F, g=gcd(wn,wd); wn/=g; wd/=g;
      var txn=trueV*wd+wn, txd=wd; g=gcd(txn,txd); txn/=g; txd/=g;
      var trueY=gcd(a,b);
      var tmn=txn+trueY*txd, tmd=txd; g=gcd(tmn,tmd); tmn/=g; tmd/=g;
      var trueZ=c*d/gcd(c,d);
      var tjn=tmn+trueZ*tmd, tjd=tmd; g=gcd(tjn,tjd); tjn/=g; tjd/=g;
      return { shape:'exponent_fraction_gcd_lcm_double_nested',
        stages:[cV===trueV, cwn*wd===wn*cwd, cxn*txd===txn*cxd, cY===trueY,
          cmn*tmd===tmn*cmd, cZ===trueZ, jn*tjd===tjn*jd],
        detail:'true V='+trueV+', W='+wn+'/'+wd+', X='+txn+'/'+txd+', Y='+trueY+
          ', M='+tmn+'/'+tmd+', Z='+trueZ+', J='+tjn+'/'+tjd };
    }
    m = t.match(/^double nested fork: inner fork: \|(\{[^}]*\})\| = (\d+); (\d+)\^(\d+) = (\d+); inner join (\d+) \* (\d+) = (\d+); middle branch: lcm\((\d+), (\d+)\) = (\d+); middle join (\d+) \+ (\d+) = (\d+); outer branch: gcd\((\d+), (\d+)\) = (\d+); outer join (\d+) \+ (\d+) = (\d+)$/) ||
        t.match(/^double nested: inner branch one: the cardinality of (\{[^}]*\}) equals (\d+); inner branch two: (\d+) to the power of (\d+) equals (\d+); inner joined: (\d+) times (\d+) equals (\d+); middle branch: the least common multiple of (\d+) and (\d+) equals (\d+); middle joined: (\d+) plus (\d+) equals (\d+); outer branch: the greatest common divisor of (\d+) and (\d+) equals (\d+); outer joined: (\d+) plus (\d+) equals (\d+)$/);
    if (m) {
      var s=parseSet(m[1]); if (!s) return null;
      var cV2=+m[2],A2=+m[3],B2=+m[4],cW=+m[5],uV2=+m[6],uW=+m[7],cX=+m[8],
          a2=+m[9],b2=+m[10],cY2=+m[11],uX=+m[12],uY2=+m[13],cM=+m[14],
          c2=+m[15],d2=+m[16],cZ2=+m[17],uM=+m[18],uZ2=+m[19],J=+m[20];
      if (cV2>99||A2<2||A2>9||B2<2||B2>4||a2<2||a2>30||b2<2||b2>30||c2<2||c2>99||d2<2||d2>99) return null;
      if (cW>99999999||cX>99999999||cY2>99999999||cM>99999999||cZ2>99999999||J>99999999) return null;
      if (uV2!==cV2||uW!==cW) return null;
      if (uX!==cX||uY2!==cY2) return null;
      if (uM!==cM||uZ2!==cZ2) return null;
      var trueV2=s.size, trueW=Math.pow(A2,B2), trueX=trueV2*trueW,
          trueY2=a2*b2/gcd(a2,b2), trueM=trueX+trueY2, trueZ2=gcd(c2,d2);
      return { shape:'cardinality_exponent_lcm_gcd_double_nested',
        stages:[cV2===trueV2, cW===trueW, cX===trueX, cY2===trueY2,
          cM===trueM, cZ2===trueZ2, J===trueM+trueZ2],
        detail:'true V='+trueV2+', W='+trueW+', X='+trueX+', Y='+trueY2+
          ', M='+trueM+', Z='+trueZ2+', J='+(trueM+trueZ2) };
    }
    return null;
  }
  var NAMES=['inner branch one','inner branch two','inner join','middle branch',
    'middle join','outer branch','outer join'];
  function check(text) {
    var f = parse(text);
    if (!f) { if (cap20) return cap20.check(text); return abstain(); }
    var allOk = f.stages.every(function (x) { return x; });
    var verdict = allOk ? 'ANSWER' : 'REJECT';
    var bad = NAMES.filter(function (_, i) { return !f.stages[i]; });
    return { verdict: verdict, kind: 'composition_double_nested_fork_join',
      claimed: f.shape, computed: f.detail, confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Stages', detail: f.detail + ' — ' + NAMES.map(function (n, i) {
            return n + ' ' + (f.stages[i] ? 'consistent' : 'INCONSISTENT'); }).join(', ') },
        { label: 'Verdict', detail: verdict + (allOk ? ' — all seven stages consistent'
            : ' — ' + bad.join('; ') + ' wrong (no majority vote, propagation does not rescue)') }
      ],
      receipt: { verdict: verdict, live_write: false, stages_ok: f.stages } };
  }
  var api = { check: check, parse: parse, family: 'arena.compose5.double_nested_fork_join', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCompose5 = api;
})(typeof window !== 'undefined' ? window : globalThis);
