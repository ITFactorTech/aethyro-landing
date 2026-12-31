// Arena capability 27 — graph theory (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap27-graph-theory-proof-cards.md Arm A.
// Six bounded shapes, exact recompute on simple undirected graphs;
// claimed result must be canonical or REJECT. Else delegates
// arena-cap26. live_write=false.
(function (root) {
  'use strict';
  var cap26 = null;
  try { if (typeof require !== 'undefined') cap26 = require('./arena-cap26.js'); } catch (e) { cap26 = null; }
  if (!cap26 && root.ArenaCap26) cap26 = root.ArenaCap26;

  // Canonical vertex list: strictly ascending A-H, ", " separated.
  function parseVerts(s, lo, hi) {
    var vs = s.split(', ');
    if (vs.length < lo || vs.length > hi) return null;
    for (var i = 0; i < vs.length; i++) {
      if (!/^[A-H]$/.test(vs[i])) return null;
      if (i && vs[i] <= vs[i - 1]) return null;
    }
    return vs;
  }
  // Canonical edge list or "none": each edge ascending letters,
  // edges strictly ascending, no loops/duplicates.
  function parseEdges(s, lo, hi) {
    if (s === 'none') return lo === 0 ? [] : null;
    var es = s.split(', ');
    if (es.length < lo || es.length > hi) return null;
    for (var i = 0; i < es.length; i++) {
      if (!/^[A-H][A-H]$/.test(es[i]) || es[i][0] >= es[i][1]) return null;
      if (i && es[i] <= es[i - 1]) return null;
    }
    return es;
  }
  function endpointsIn(edges, verts) {
    return edges.every(function (e) {
      return verts.indexOf(e[0]) >= 0 && verts.indexOf(e[1]) >= 0;
    });
  }
  function adjacency(verts, edges) {
    var m = {};
    verts.forEach(function (v) { m[v] = []; });
    edges.forEach(function (e) {
      if (!m[e[0]]) m[e[0]] = [];
      if (!m[e[1]]) m[e[1]] = [];
      m[e[0]].push(e[1]); m[e[1]].push(e[0]);
    });
    return m;
  }
  function componentCount(verts, edges) {
    var m = adjacency(verts, edges), seen = {}, n = 0;
    verts.forEach(function (s) {
      if (seen[s]) return;
      n++; seen[s] = true;
      var q = [s];
      while (q.length) {
        var x = q.pop();
        (m[x] || []).forEach(function (y) {
          if (!seen[y]) { seen[y] = true; q.push(y); }
        });
      }
    });
    return n;
  }
  function distance(edges, u, v) {
    var verts = [];
    edges.forEach(function (e) {
      if (verts.indexOf(e[0]) < 0) verts.push(e[0]);
      if (verts.indexOf(e[1]) < 0) verts.push(e[1]);
    });
    var m = adjacency(verts, edges), d = {}, q = [u];
    d[u] = 0;
    while (q.length) {
      var x = q.shift();
      if (x === v) return d[x];
      (m[x] || []).forEach(function (y) {
        if (d[y] === undefined) { d[y] = d[x] + 1; q.push(y); }
      });
    }
    return null;
  }
  function bipartite(verts, edges) {
    var m = adjacency(verts, edges), color = {};
    for (var i = 0; i < verts.length; i++) {
      var s = verts[i];
      if (color[s] !== undefined) continue;
      color[s] = 0;
      var q = [s];
      while (q.length) {
        var x = q.shift(), nbrs = m[x] || [];
        for (var j = 0; j < nbrs.length; j++) {
          var y = nbrs[j];
          if (color[y] === undefined) { color[y] = color[x] ^ 1; q.push(y); }
          else if (color[y] === color[x]) return false;
        }
      }
    }
    return true;
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^(?:the )?degree of vertex ([A-H]) in (?:the )?graph with edges (.+?) (?:=|equals) (-?\d+)$/);
    if (m) return { kind: 'degree', v: m[1], edges: m[2], claim: m[3] };
    m = t.match(/^(?:the )?shortest path length from ([A-H]) to ([A-H]) in (?:the )?graph with edges (.+?) (?:=|equals) (-?\d+)$/);
    if (m) return { kind: 'path', u: m[1], v: m[2], edges: m[3], claim: m[4] };
    m = t.match(/^(?:the )?number of connected components in (?:the )?graph with vertices (.+?) and edges (.+?) (?:=|equals) (-?\d+)$/);
    if (m) return { kind: 'components', verts: m[1], edges: m[2], claim: m[3] };
    m = t.match(/^(?:the )?graph with vertices (.+?) and edges (.+?) is a tree(?: = |: )(yes|no)$/);
    if (m) return { kind: 'tree', verts: m[1], edges: m[2], claim: m[3] };
    m = t.match(/^(?:the )?graph with vertices (.+?) and edges (.+?) is bipartite(?: = |: )(yes|no)$/);
    if (m) return { kind: 'bipartite', verts: m[1], edges: m[2], claim: m[3] };
    m = t.match(/^(?:the )?number of edges in (?:the )?complement of (?:the )?graph with vertices (.+?) and edges (.+?) (?:=|equals) (-?\d+)$/);
    if (m) return { kind: 'complement', verts: m[1], edges: m[2], claim: m[3] };
    return null;
  }

  function solve(f) {
    var verts, edges;
    if (f.kind === 'degree') {
      edges = parseEdges(f.edges, 2, 10);
      if (!edges) return null;
      var deg = edges.filter(function (e) { return e.indexOf(f.v) >= 0; }).length;
      if (deg === 0) return null; // V not an endpoint: out of scope
      return String(deg);
    }
    if (f.kind === 'path') {
      edges = parseEdges(f.edges, 3, 12);
      if (!edges || f.u === f.v) return null;
      var d = distance(edges, f.u, f.v);
      if (d === null) return null; // disconnected/absent: out of scope
      return String(d);
    }
    if (f.kind === 'components') {
      verts = parseVerts(f.verts, 4, 8);
      edges = parseEdges(f.edges, 1, 12);
      if (!verts || !edges || !endpointsIn(edges, verts)) return null;
      return String(componentCount(verts, edges));
    }
    if (f.kind === 'tree') {
      verts = parseVerts(f.verts, 3, 8);
      edges = parseEdges(f.edges, 1, 12);
      if (!verts || !edges || !endpointsIn(edges, verts)) return null;
      var isTree = componentCount(verts, edges) === 1 &&
                   edges.length === verts.length - 1;
      return isTree ? 'yes' : 'no';
    }
    if (f.kind === 'bipartite') {
      verts = parseVerts(f.verts, 3, 8);
      edges = parseEdges(f.edges, 2, 12);
      if (!verts || !edges || !endpointsIn(edges, verts)) return null;
      return bipartite(verts, edges) ? 'yes' : 'no';
    }
    if (f.kind === 'complement') {
      verts = parseVerts(f.verts, 4, 8);
      edges = parseEdges(f.edges, 0, 12);
      if (!verts || !edges || !endpointsIn(edges, verts)) return null;
      var v = verts.length;
      return String(v * (v - 1) / 2 - edges.length);
    }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap26) return cap26.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'graph_' + f.kind,
      claimed: String(text).trim(), computed: truth, confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (edge-count/vertex-count/flipped-yes-no/ordered-pairs trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap27.graph_theory', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap27 = api;
})(typeof window !== 'undefined' ? window : globalThis);
