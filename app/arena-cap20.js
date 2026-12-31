// Arena capability 20 — linear inequality solution sets (pilot tier).
// Prereg: prereg-2026-12-29-arena-compose4-cap20-inequalities.md Arm B.
// Exact rational bound (c-b)/a; direction flips iff a<0; strictness must
// match. Scope-locked forms; else delegates arena-compose4. live_write=false.
(function (root) {
  'use strict';
  var compose4 = null;
  try { if (typeof require !== 'undefined') compose4 = require('./arena-compose4.js'); } catch (e) { compose4 = null; }
  if (!compose4 && root.ArenaCompose4) compose4 = root.ArenaCompose4;
  var WORD = { 'less than':'<', 'at most':'<=', 'greater than':'>', 'at least':'>=' };
  var FLIP = { '<':'>', '<=':'>=', '>':'<', '>=':'<=' };
  function parse(text){
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^(-?\d*)x ([+-]) (\d+) (<=|>=|<|>) (-?\d+) solution x (<=|>=|<|>) (-?\d+)$/);
    if (m) {
      var a = m[1]==='' ? 1 : m[1]==='-' ? -1 : +m[1];
      return { a:a, b:(m[2]==='-'?-1:1)*(+m[3]), op:m[4], c:+m[5], claimOp:m[6], k:+m[7] };
    }
    m = t.match(/^the solution of (-?\d+)x (plus|minus) (\d+) (less than|at most|greater than|at least) (-?\d+) is x (less than|at most|greater than|at least) (-?\d+)$/);
    if (m) return { a:+m[1], b:(m[2]==='minus'?-1:1)*(+m[3]), op:WORD[m[4]], c:+m[5],
      claimOp:WORD[m[6]], k:+m[7] };
    return null;
  }
  function check(text){
    var f = parse(text);
    if (!f || f.a===0 || Math.abs(f.a)>9 || Math.abs(f.b)>20 ||
        Math.abs(f.c)>300 || Math.abs(f.k)>30) {
      if (compose4) return compose4.check(text);
      return { verdict:'ABSTAIN', kind:null, claimed:null, computed:null, confidence:0,
        abstainMeter:100, steps:[], receipt:{ verdict:'ABSTAIN', live_write:false } };
    }
    // True bound (c-b)/a exactly; claim k matches iff k*a === c-b.
    var trueOp = f.a<0 ? FLIP[f.op] : f.op;
    var boundOk = f.k*f.a === f.c-f.b;
    var verdict = (boundOk && f.claimOp===trueOp) ? 'ANSWER' : 'REJECT';
    var truth = 'x ' + trueOp + ' ' + ((f.c-f.b)/f.a);
    return { verdict:verdict, kind:'linear_inequality',
      claimed:'x '+f.claimOp+' '+f.k, computed:truth, confidence:100, abstainMeter:0,
      steps:[ { label:'Solve', detail:'divide by a='+f.a+(f.a<0?' (negative: direction flips)':'')+
                '; true solution '+truth+'; claimed x '+f.claimOp+' '+f.k },
              { label:'Verdict', detail:verdict+(verdict==='ANSWER'?' — equivalent solution set'
                :' — not equivalent (direction/strictness/bound trap caught)') } ],
      receipt:{ verdict:verdict, live_write:false } };
  }
  var api = { check:check, parse:parse, family:'arena.cap20.linear_inequalities', live_write:false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap20 = api;
})(typeof window !== 'undefined' ? window : globalThis);
