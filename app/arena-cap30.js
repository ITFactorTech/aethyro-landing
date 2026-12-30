// Arena capability 30 — data structures (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap30-data-structures.md
// Six bounded shapes, exact recompute; canonical claim or REJECT.
// Else delegates arena-cap29. live_write=false.
(function (root) {
  'use strict';
  var cap29 = null;
  try { if (typeof require !== 'undefined') cap29 = require('./arena-cap29.js'); } catch (e) { cap29 = null; }
  if (!cap29 && root.ArenaCap29) cap29 = root.ArenaCap29;

  function parseOps(s, add, rem) {
    var parts = s.split(', '), ops = [];
    if (parts.length < 3 || parts.length > 8) return null;
    for (var i = 0; i < parts.length; i++) {
      var m = parts[i].match(new RegExp('^' + add + ' (\\d+)$'));
      if (m) { var v = +m[1]; if (v < 1 || v > 99) return null; ops.push(v); }
      else if (parts[i] === rem) ops.push(null);
      else return null;
    }
    return ops;
  }
  function runOps(ops, isStack) {
    var state = [], removed = 0;
    for (var i = 0; i < ops.length; i++) {
      if (ops[i] === null) {
        if (!state.length) return null;
        if (isStack) state.pop(); else state.shift();
        removed++;
      } else state.push(ops[i]);
    }
    if (!state.length || !removed) return null;
    return isStack ? state[state.length - 1] : state[0];
  }
  function parseList(s, sep) {
    var parts = s.split(sep), out = [];
    for (var i = 0; i < parts.length; i++) {
      if (!/^-?\d+$/.test(parts[i])) return null;
      out.push(+parts[i]);
    }
    return out;
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^stack (.+) top equals (-?\d+)$/) ||
        t.match(/^after stack operations (.+), the top of the stack is (-?\d+)$/);
    if (m) return { kind: 'stack', ops: parseOps(m[1], 'push', 'pop'), claim: m[2] };
    m = t.match(/^queue (.+) front equals (-?\d+)$/) ||
        t.match(/^after queue operations (.+), the front of the queue is (-?\d+)$/);
    if (m) return { kind: 'queue', ops: parseOps(m[1], 'enqueue', 'dequeue'), claim: m[2] };
    m = t.match(/^bst insert ([\d, ]+) inorder traversal equals (-?[\d, -]+)$/) ||
        t.match(/^inserting ([\d, ]+) into a binary search tree gives inorder traversal (-?[\d, -]+)$/);
    if (m) return { kind: 'bst', vals: parseList(m[1], ', '), claim: m[2] };
    m = t.match(/^binary heap with (\d+) nodes height equals (-?\d+)$/) ||
        t.match(/^a binary heap containing (\d+) nodes has height (-?\d+)$/);
    if (m) return { kind: 'heap', N: +m[1], claim: m[2] };
    m = t.match(/^hash table with (\d+) buckets key hash (\d+) bucket index equals (-?\d+)$/);
    if (m) return { kind: 'hash', buckets: +m[1], h: +m[2], claim: m[3] };
    m = t.match(/^a key with hash (\d+) goes into bucket (-?\d+) of a hash table with (\d+) buckets$/);
    if (m) return { kind: 'hash', h: +m[1], claim: m[2], buckets: +m[3] };
    m = t.match(/^linked list ([\d ->]+) reversed equals (-?[\d ->-]+)$/) ||
        t.match(/^reversing the linked list ([\d ->]+) gives (-?[\d ->-]+)$/);
    if (m) return { kind: 'linked', vals: parseList(m[1], ' -> '), claim: m[2] };
    return null;
  }

  function solve(f) {
    if (f.kind === 'stack' || f.kind === 'queue') {
      if (!f.ops) return null;
      var v = runOps(f.ops, f.kind === 'stack');
      return v === null ? null : String(v);
    }
    if (f.kind === 'bst') {
      if (!f.vals || f.vals.length < 4 || f.vals.length > 8) return null;
      var seen = {};
      for (var i = 0; i < f.vals.length; i++) {
        if (f.vals[i] < 1 || f.vals[i] > 99 || seen[f.vals[i]]) return null;
        seen[f.vals[i]] = true;
      }
      return f.vals.slice().sort(function (a, b) { return a - b; }).join(', ');
    }
    if (f.kind === 'heap') {
      if (f.N < 1 || f.N > 1000) return null;
      return String(Math.floor(Math.log2(f.N)));
    }
    if (f.kind === 'hash') {
      if (f.buckets < 2 || f.buckets > 64 || f.h > 10000) return null;
      return String(f.h % f.buckets);
    }
    if (f.kind === 'linked') {
      if (!f.vals || f.vals.length < 3 || f.vals.length > 7) return null;
      for (var j = 0; j < f.vals.length; j++)
        if (f.vals[j] < 1 || f.vals[j] > 99) return null;
      return f.vals.slice().reverse().join(' -> ');
    }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap29) return cap29.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'ds_' + f.kind,
      claimed: String(text).trim(), computed: truth, confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (LIFO/FIFO, order, off-by-one trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap30.data_structures', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap30 = api;
})(typeof window !== 'undefined' ? window : globalThis);
