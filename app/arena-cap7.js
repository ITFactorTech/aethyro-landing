// Arena capability 7 — geometry verification (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap7-geometry.md. Scope-locked forms
// only; everything else delegates to arena-cap6 unchanged. Exact integer /
// half-integer (scaled x2) / symbolic-pi recompute. No LLM/network,
// live_write=false.
(function (root) {
  'use strict';
  var cap6 = null;
  try { if (typeof require !== 'undefined') cap6 = require('./arena-cap6.js'); } catch (e) { cap6 = null; }
  if (!cap6 && root.ArenaCap6) cap6 = root.ArenaCap6;

  var N = '(\\d{1,5})';
  var A = '(\\d{1,5}(?:\\.5)?)';
  var FORMS = [
    { op:'perimeter',  re:new RegExp('^perimeter rectangle ' + N + ' by ' + N + ' = ' + N + '$') },
    { op:'triangle',   re:new RegExp('^area triangle base ' + N + ' height ' + N + ' = ' + A + '$') },
    { op:'circle',     re:new RegExp('^area circle radius ' + N + ' = ' + N + ' pi$') },
    { op:'hypotenuse', re:new RegExp('^hypotenuse legs ' + N + ' and ' + N + ' = ' + N + '$') },
    { op:'perimeter',  re:new RegExp('^perimeter of rectangle length ' + N + ' width ' + N + ' equals ' + N + '$') },
    { op:'triangle',   re:new RegExp('^area of triangle with base ' + N + ' and height ' + N + ' equals ' + A + '$') },
    { op:'circle',     re:new RegExp('^area of circle with radius ' + N + ' equals ' + N + ' pi$') },
    { op:'hypotenuse', re:new RegExp('^hypotenuse of right triangle with legs ' + N + ' and ' + N + ' equals ' + N + '$') }
  ];
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var op = FORMS[i].op, f;
      if (op === 'circle') f = { op:op, x:+m[1], y:null, claimed:+m[2] };
      else if (op === 'triangle') f = { op:op, x:+m[1], y:+m[2], claimed:Math.round(parseFloat(m[3]) * 2) }; // scaled x2
      else f = { op:op, x:+m[1], y:+m[2], claimed:+m[3] };
      if (op === 'perimeter' && (f.x < 2 || f.x > 99 || f.y < 2 || f.y > 99 ||
          f.claimed < 1 || f.claimed > 10000)) return null;
      if (op === 'triangle' && (f.x < 2 || f.x > 60 || f.y < 2 || f.y > 60 ||
          f.claimed < 1 || f.claimed > 20000)) return null;
      if (op === 'circle' && (f.x < 2 || f.x > 30 ||
          f.claimed < 1 || f.claimed > 10000)) return null;
      if (op === 'hypotenuse' && (f.x < 3 || f.x > 200 || f.y < 3 || f.y > 200 ||
          f.claimed < 5 || f.claimed > 10000)) return null;
      return f;
    }
    return null;
  }
  function evaluate(f) {
    if (f.op === 'perimeter') {
      var p = 2 * (f.x + f.y);
      return { ok: f.claimed === p, detail: '2*(' + f.x + '+' + f.y + ')=' + p };
    }
    if (f.op === 'triangle') {
      var a2 = f.x * f.y; // area scaled x2
      return { ok: f.claimed === a2,
               detail: f.x + '*' + f.y + '/2=' + (a2 / 2) };
    }
    if (f.op === 'circle') {
      var c = f.x * f.x;
      return { ok: f.claimed === c, detail: 'pi*' + f.x + '^2=' + c + ' pi' };
    }
    var lhs = f.claimed * f.claimed, rhs = f.x * f.x + f.y * f.y;
    return { ok: lhs === rhs,
             detail: f.x + '^2+' + f.y + '^2=' + rhs + ' vs claimed^2=' + lhs };
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap6) return cap6.check(text);
      return { verdict:'ABSTAIN', kind:null, claimed:null, computed:null, confidence:0,
        abstainMeter:100, steps:[], receipt:{ verdict:'ABSTAIN', live_write:false } };
    }
    var ev = evaluate(f);
    var verdict = ev.ok ? 'ANSWER' : 'REJECT';
    var claimed = f.op === 'triangle' ? f.claimed / 2
                : f.op === 'circle' ? f.claimed + ' pi' : f.claimed;
    return { verdict:verdict, kind:'geometry', claimed:claimed, computed:ev.detail,
      confidence:100, abstainMeter:0,
      steps:[
        { label:'Parse', detail:'op ' + f.op + ', x=' + f.x +
            (f.y === null ? '' : ', y=' + f.y) + ', claimed ' + claimed },
        { label:'Recompute exactly', detail:ev.detail },
        { label:'Verdict', detail:verdict + (ev.ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt:{ verdict:verdict, live_write:false } };
  }
  var api={ check:check, parse:parse, family:'arena.cap7.geometry', live_write:false };
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  root.ArenaCap7=api;
})(typeof window!=='undefined'?window:globalThis);
