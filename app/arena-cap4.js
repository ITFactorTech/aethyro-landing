// Arena capability 4 — unit conversion verification (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap4-unit-conversion.md. Scope-locked
// adjacent pairs only; everything else delegates to arena-cap3 unchanged.
// Exact rational (scaled-integer) recompute. No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap3 = null;
  try { if (typeof require !== 'undefined') cap3 = require('./arena-cap3.js'); } catch (e) { cap3 = null; }
  if (!cap3 && root.ArenaCap3) cap3 = root.ArenaCap3;

  // [large, small, factor, largeWords, smallWords]
  var PAIRS = [
    ['km','m',1000,['kilometer','kilometers'],['meter','meters']],
    ['m','cm',100,['meter','meters'],['centimeter','centimeters']],
    ['cm','mm',10,['centimeter','centimeters'],['millimeter','millimeters']],
    ['kg','g',1000,['kilogram','kilograms'],['gram','grams']],
    ['g','mg',1000,['gram','grams'],['milligram','milligrams']],
    ['L','mL',1000,['liter','liters'],['milliliter','milliliters']],
    ['h','min',60,['hour','hours'],['minute','minutes']],
    ['min','s',60,['minute','minutes'],['second','seconds']]
  ];
  // unit token -> list of [pairIndex, isLarge]
  var UNITS = {};
  PAIRS.forEach(function (p, i) {
    [[p[0], true], [p[1], false]].forEach(function (u) {
      (UNITS[u[0]] = UNITS[u[0]] || []).push([i, u[1]]);
    });
    p[3].forEach(function (w) { (UNITS[w] = UNITS[w] || []).push([i, true]); });
    p[4].forEach(function (w) { (UNITS[w] = UNITS[w] || []).push([i, false]); });
  });
  var NUM = '(\\d{1,7}(?:\\.\\d{1,3})?)';
  var UNIT = '([A-Za-z]+)';
  var RE0 = new RegExp('^' + NUM + '\\s*' + UNIT + '\\s*=\\s*' + NUM + '\\s*' + UNIT + '$');
  var RE1 = new RegExp('^' + NUM + '\\s+' + UNIT + '\\s+equals\\s+' + NUM + '\\s+' + UNIT + '$');
  // decimal string -> scaled integer x1000, or null
  function scaled(s) {
    var m = s.match(/^(\d+)(?:\.(\d{1,3}))?$/); if (!m) return null;
    return (+m[1]) * 1000 + (m[2] ? +m[2].padEnd(3, '0') : 0);
  }
  function parse(text) {
    var t = String(text == null ? '' : text).trim();
    var m = t.match(RE0) || t.toLowerCase().match(RE1);
    if (!m) return null;
    var src = scaled(m[1]), claimed = scaled(m[3]);
    if (src == null || claimed == null || src <= 0) return null;
    if (src > 999999999) return null;            // source <= 999999.999 (scope, amend.2)
    if (claimed > 10000000000) return null;      // claimed <= 10,000,000
    var a = UNITS[m[2]], b = UNITS[m[4]];
    if (!a || !b) return null;
    for (var i = 0; i < a.length; i++) for (var j = 0; j < b.length; j++) {
      if (a[i][0] === b[j][0] && a[i][1] !== b[j][1]) {
        var factor = PAIRS[a[i][0]][2], reverse = !a[i][1];
        // truth scaled x1000: exact; reverse requires divisibility check via cross-mult
        return { src: src, claimed: claimed, factor: factor, reverse: reverse,
          srcUnit: m[2], dstUnit: m[4] };
      }
    }
    return null; // non-adjacent / cross-dimension: out of scope
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap3) return cap3.check(text);
      return { verdict:'ABSTAIN', kind:null, claimed:null, computed:null, confidence:0,
        abstainMeter:100, steps:[], receipt:{ verdict:'ABSTAIN', live_write:false } };
    }
    // consistent iff claimed == src*factor (forward) or claimed*factor == src (reverse)
    var ok = f.reverse ? (f.claimed * f.factor === f.src)
                       : (f.claimed === f.src * f.factor);
    var computedScaled = f.reverse ? f.src / f.factor : f.src * f.factor;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict:verdict, kind:'unit_conversion',
      claimed:f.claimed / 1000, computed:computedScaled / 1000,
      confidence:100, abstainMeter:0,
      steps:[
        { label:'Parse', detail:(f.src/1000)+' '+f.srcUnit+' = '+(f.claimed/1000)+' '+f.dstUnit+' (claimed)' },
        { label:'Recompute exactly', detail:'factor '+f.factor+(f.reverse?' (reverse)':'')+' -> '+(computedScaled/1000)+' '+f.dstUnit },
        { label:'Verdict', detail:verdict+(ok?' — consistent':' — inconsistent, trap caught') }
      ],
      receipt:{ verdict:verdict, live_write:false } };
  }
  var api={ check:check, parse:parse, family:'arena.cap4.unit_conversion', live_write:false };
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  root.ArenaCap4=api;
})(typeof window!=='undefined'?window:globalThis);
