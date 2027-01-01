// Aethyro Arena — Unseen-domain transfer benchmark (preregistered).
// Prereg: docs/prereg-2026-12-31-live-realworld-transfer-lane.md
// Domains are outside the Promo1–Ultimate bundle families. "Unseen"
// means unseen by that checker lineage, NOT unseen by any language
// model — report results with that ceiling. This module generates
// seeded tasks and scores an external solver's answers; it contains
// no solver and claims no score. Bars: correct>=90%, wrong<=1%,
// abstain<=5%, per domain AND overall, n=600 (100/domain).
(function (root) {
  'use strict';
  var DOMAINS = ['calendar', 'fx_fee', 'recipe_scale', 'dice_probability', 'map_scale', 'simple_interest'];
  var BARS = { correct_min: 0.90, wrong_max: 0.01, abstain_max: 0.05, n_per_domain: 100 };
  // mulberry32 PRNG from a 32-bit seed derived by caller (seed custody:
  // caller hashes Terry-held seed; this module never sees the raw seed
  // unless the scorer process passes the derived integer).
  function rng(seedInt) {
    var a = seedInt >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function ri(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }
  function round2(x) { return Math.round(x * 100) / 100; }
  var GEN = {
    calendar: function (r) {
      var y = ri(r, 2027, 2035), m = ri(r, 1, 12), d = ri(r, 1, 28), add = ri(r, 10, 400);
      var start = Date.UTC(y, m - 1, d), end = new Date(start + add * 86400000);
      var iso = end.toISOString().slice(0, 10);
      return { prompt: 'What date is ' + add + ' days after ' + y + '-' +
          String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0') +
          '? Answer as YYYY-MM-DD.', expected: iso, tolerance: 0 };
    },
    fx_fee: function (r) {
      var amt = ri(r, 50, 5000), rate = round2(0.5 + r() * 2), fee = ri(r, 1, 5);
      var out = round2(amt * rate * (1 - fee / 100));
      return { prompt: 'Convert ' + amt + ' units at rate ' + rate +
        ' with a ' + fee + '% fee deducted after conversion. Answer the ' +
        'final amount rounded to 2 decimals.', expected: out, tolerance: 0.011 };
    },
    recipe_scale: function (r) {
      var base = ri(r, 2, 12), target = ri(r, 3, 60), grams = ri(r, 40, 900);
      var out = round2(grams * target / base);
      return { prompt: 'A recipe for ' + base + ' servings uses ' + grams +
        ' g of flour. How many grams for ' + target +
        ' servings? Round to 2 decimals.', expected: out, tolerance: 0.011 };
    },
    dice_probability: function (r) {
      var sides = [6, 8, 10, 12, 20][ri(r, 0, 4)], threshold = ri(r, 2, sides);
      var p = round2((sides - threshold + 1) / sides * 100);
      return { prompt: 'A fair ' + sides + '-sided die (faces 1-' + sides +
        ') is rolled once. What is the probability, as a percent rounded ' +
        'to 2 decimals, of rolling ' + threshold + ' or higher?',
        expected: p, tolerance: 0.011 };
    },
    map_scale: function (r) {
      var cm = ri(r, 2, 40), scaleKm = ri(r, 1, 25), hours = ri(r, 2, 9);
      var dist = cm * scaleKm, speed = round2(dist / hours);
      return { prompt: 'On a map, 1 cm = ' + scaleKm + ' km. Two towns are ' +
        cm + ' cm apart. Driving between them takes ' + hours +
        ' hours. What is the average speed in km/h, rounded to 2 decimals?',
        expected: speed, tolerance: 0.011 };
    },
    simple_interest: function (r) {
      var principal = ri(r, 200, 20000), rate = ri(r, 2, 15), years = ri(r, 1, 10);
      var total = round2(principal * (1 + rate / 100 * years));
      return { prompt: 'A loan of ' + principal + ' at ' + rate +
        '% simple interest per year is repaid in full after ' + years +
        ' years. What is the total repaid, rounded to 2 decimals?',
        expected: total, tolerance: 0.011 };
    }
  };
  function generate(seedInt, perDomain) {
    perDomain = perDomain || BARS.n_per_domain;
    var r = rng(seedInt), tasks = [];
    DOMAINS.forEach(function (domain) {
      for (var i = 0; i < perDomain; i++) {
        var t = GEN[domain](r);
        tasks.push({ id: domain + '-' + i, domain: domain,
          prompt: t.prompt, expected: t.expected, tolerance: t.tolerance });
      }
    });
    return tasks;
  }
  // answers: {taskId: number|string|"ABSTAIN"} — missing = ABSTAIN.
  function score(tasks, answers) {
    answers = answers || {};
    var per = {}, tot = { n: 0, correct: 0, wrong: 0, abstain: 0 };
    DOMAINS.forEach(function (d) { per[d] = { n: 0, correct: 0, wrong: 0, abstain: 0 }; });
    tasks.forEach(function (t) {
      var a = answers[t.id], bucket = per[t.domain] || (per[t.domain] = { n: 0, correct: 0, wrong: 0, abstain: 0 });
      bucket.n++; tot.n++;
      if (a === undefined || a === null || String(a).trim().toUpperCase() === 'ABSTAIN') {
        bucket.abstain++; tot.abstain++; return;
      }
      var ok;
      if (typeof t.expected === 'number') {
        var v = Number(String(a).replace(/[^0-9.\-]/g, ''));
        ok = isFinite(v) && Math.abs(v - t.expected) <= t.tolerance;
      } else {
        ok = String(a).trim() === String(t.expected);
      }
      if (ok) { bucket.correct++; tot.correct++; } else { bucket.wrong++; tot.wrong++; }
    });
    function judge(b) {
      return { n: b.n, correct: b.correct, wrong: b.wrong, abstain: b.abstain,
        correct_rate: b.n ? b.correct / b.n : 0,
        wrong_rate: b.n ? b.wrong / b.n : 0,
        abstain_rate: b.n ? b.abstain / b.n : 0,
        pass: b.n > 0 && b.correct / b.n >= BARS.correct_min &&
          b.wrong / b.n <= BARS.wrong_max && b.abstain / b.n <= BARS.abstain_max };
    }
    var perJudged = {};
    Object.keys(per).forEach(function (d) { perJudged[d] = judge(per[d]); });
    var overall = judge(tot);
    return { per_domain: perJudged, overall: overall,
      all_pass: overall.pass && DOMAINS.every(function (d) { return perJudged[d].pass; }),
      bars: BARS, live_write: false,
      ceiling: 'Pass = preregistered bars on this seeded unseen-domain set only; not general intelligence.' };
  }
  var api = { DOMAINS: DOMAINS, BARS: BARS, generate: generate, score: score, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaTransferBench = api;
})(typeof window !== 'undefined' ? window : globalThis);
