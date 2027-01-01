// Aethyro Arena — Transfer solver candidate (prompt-only).
// Prereg: docs/prereg-2026-12-31-live-nokeys-transfer-solver.md
// sha256:ad1eade496e78ca34953525c12fb3e2cb29dd1011f67f603074fcfdc87a68227
// Reads ONLY prompt text. Never imports the benchmark generator,
// never sees expected answers. Unrecognized/ambiguous/out-of-range
// => ABSTAIN, never a guess. Ceiling: prompt templates were visible
// while authoring this solver; a custody pass would prove templated
// prompt-parsing + arithmetic/date competence in six domains only,
// not general intelligence.
(function (root) {
  'use strict';
  function round2(x) { return Math.round(x * 100) / 100; }
  function num(s) { var v = Number(s); return isFinite(v) ? v : null; }
  function inRange(v, lo, hi) { return v !== null && v >= lo && v <= hi; }

  function solveCalendar(p) {
    var m = /(\d{1,5})\s+days?\s+(after|from|before)\s+(\d{4})-(\d{2})-(\d{2})/i.exec(p);
    if (!m) return null;
    var days = num(m[1]), y = num(m[3]), mo = num(m[4]), d = num(m[5]);
    if (!inRange(days, 0, 36500) || !inRange(mo, 1, 12) || !inRange(d, 1, 31)) return null;
    var start = Date.UTC(y, mo - 1, d);
    var check = new Date(start);
    // Reject impossible dates (e.g. Feb 30 rolls over in Date.UTC).
    if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 ||
        check.getUTCDate() !== d) return null;
    var delta = (m[2].toLowerCase() === 'before' ? -days : days) * 86400000;
    return new Date(start + delta).toISOString().slice(0, 10);
  }

  function solveFx(p) {
    var m = /convert\s+([\d,]+(?:\.\d+)?)\s+units?\s+at\s+(?:a\s+)?rate\s+(?:of\s+)?([\d]+(?:\.\d+)?)/i.exec(p);
    if (!m) return null;
    var amt = num(m[1].replace(/,/g, '')), rate = num(m[2]);
    if (!inRange(amt, 0, 1e9) || !inRange(rate, 0, 1e6)) return null;
    var fee = /([\d]+(?:\.\d+)?)\s*%\s*fee/i.exec(p);
    var feePct = fee ? num(fee[1]) : 0;
    if (!inRange(feePct, 0, 100)) return null;
    if (/fee/i.test(p) && !fee) return null; // fee mentioned, unparseable
    return round2(amt * rate * (1 - feePct / 100));
  }

  function solveRecipe(p) {
    var m = /recipe\s+for\s+([\d]+(?:\.\d+)?)\s+servings?\s+uses\s+([\d,]+(?:\.\d+)?)\s*g\b/i.exec(p);
    var t = /how\s+many\s+grams?\s+for\s+([\d]+(?:\.\d+)?)\s+servings?/i.exec(p);
    if (!m || !t) return null;
    var base = num(m[1]), grams = num(m[2].replace(/,/g, '')), target = num(t[1]);
    if (!inRange(base, 0.001, 1e6) || !inRange(grams, 0, 1e9) ||
        !inRange(target, 0, 1e6)) return null;
    return round2(grams * target / base);
  }

  function solveDice(p) {
    var m = /([\d]+)-sided\s+die/i.exec(p);
    var t = /rolling\s+([\d]+)\s+or\s+(higher|lower)/i.exec(p);
    if (!m || !t) return null;
    var sides = num(m[1]), threshold = num(t[1]);
    if (!Number.isInteger(sides) || !inRange(sides, 2, 1000) ||
        !Number.isInteger(threshold) || !inRange(threshold, 1, sides)) return null;
    var favourable = t[2].toLowerCase() === 'higher'
      ? sides - threshold + 1 : threshold;
    return round2(favourable / sides * 100);
  }

  function solveMap(p) {
    var scale = /1\s*cm\s*=\s*([\d]+(?:\.\d+)?)\s*km/i.exec(p);
    var apart = /([\d]+(?:\.\d+)?)\s*cm\s+apart/i.exec(p);
    var hours = /takes\s+([\d]+(?:\.\d+)?)\s+hours?/i.exec(p);
    if (!scale || !apart || !hours) return null;
    var kmPerCm = num(scale[1]), cm = num(apart[1]), h = num(hours[1]);
    if (!inRange(kmPerCm, 0, 1e6) || !inRange(cm, 0, 1e6) ||
        !inRange(h, 0.001, 1e6)) return null;
    if (!/speed/i.test(p)) return null;
    return round2(cm * kmPerCm / h);
  }

  function solveInterest(p) {
    var m = /loan\s+of\s+([\d,]+(?:\.\d+)?)\s+at\s+([\d]+(?:\.\d+)?)\s*%\s*simple\s+interest/i.exec(p);
    var y = /after\s+([\d]+(?:\.\d+)?)\s+years?/i.exec(p);
    if (!m || !y) return null;
    var principal = num(m[1].replace(/,/g, '')), rate = num(m[2]), years = num(y[1]);
    if (!inRange(principal, 0, 1e12) || !inRange(rate, 0, 1000) ||
        !inRange(years, 0, 200)) return null;
    var interest = principal * rate / 100 * years;
    if (/how\s+much\s+interest|interest\s+(?:is\s+)?(?:paid|earned|charged)/i.test(p) &&
        !/total\s+repaid/i.test(p)) return round2(interest);
    if (!/total\s+repaid|repaid\s+in\s+full/i.test(p)) return null;
    return round2(principal + interest);
  }

  var SOLVERS = [
    { domain: 'calendar', re: /\bdays?\s+(after|from|before)\s+\d{4}-\d{2}-\d{2}/i, fn: solveCalendar },
    { domain: 'fx_fee', re: /\bconvert\b[\s\S]*\brate\b/i, fn: solveFx },
    { domain: 'recipe_scale', re: /\brecipe\b[\s\S]*\bservings?\b/i, fn: solveRecipe },
    { domain: 'dice_probability', re: /-sided\s+die/i, fn: solveDice },
    { domain: 'map_scale', re: /\bmap\b[\s\S]*\bcm\b/i, fn: solveMap },
    { domain: 'simple_interest', re: /\bsimple\s+interest\b/i, fn: solveInterest }
  ];

  // Returns answer (number|string) or "ABSTAIN". If more than one
  // domain pattern matches, the prompt is ambiguous => ABSTAIN.
  function solve(prompt) {
    if (typeof prompt !== 'string' || !prompt.trim()) return 'ABSTAIN';
    var matched = SOLVERS.filter(function (s) { return s.re.test(prompt); });
    if (matched.length !== 1) return 'ABSTAIN';
    var out = matched[0].fn(prompt);
    if (out === null || out === undefined ||
        (typeof out === 'number' && !isFinite(out))) return 'ABSTAIN';
    return out;
  }

  // tasks: [{id, prompt}] only. Any expected-answer field anywhere
  // in the input is a leak: refuse the whole batch (fail closed).
  function solveTasks(tasks) {
    if (!Array.isArray(tasks)) throw new Error('tasks_not_array');
    var answers = {}, abstain = 0;
    tasks.forEach(function (t) {
      if (!t || typeof t !== 'object' || typeof t.id !== 'string')
        throw new Error('task_missing_id');
      if ('expected' in t || 'tolerance' in t || 'answer' in t)
        throw new Error('leak_guard_expected_field_present');
      var a = solve(t.prompt);
      answers[t.id] = a;
      if (a === 'ABSTAIN') abstain++;
    });
    return { answers: answers,
      summary: { n: tasks.length, answered: tasks.length - abstain, abstain: abstain },
      solver: 'arena-transfer-solver', prompt_only: true, live_write: false,
      ceiling: 'Templated six-domain prompt parsing only; not general intelligence.' };
  }

  var api = { solve: solve, solveTasks: solveTasks, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaTransferSolver = api;
})(typeof window !== 'undefined' ? window : globalThis);
