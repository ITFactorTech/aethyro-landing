// Arena cap27 graph theory pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap27-graph-theory-proof-cards.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap27-baseline-20261229-B', candidate:'arena-cap27-candidate-20261229-C',
  transfer:'arena-cap27-transfer-20261229-T', retention_immediate:'arena-cap27-retention-20261229-R' };
const LETTERS = 'ABCDEFGH';
export function allEdges(verts){
  const out=[];
  for(let i=0;i<verts.length;i++) for(let j=i+1;j<verts.length;j++) out.push(verts[i]+verts[j]);
  return out;
}
export function adj(verts,edges){
  const m=new Map(verts.map(v=>[v,[]]));
  for(const e of edges){ if(!m.has(e[0]))m.set(e[0],[]); if(!m.has(e[1]))m.set(e[1],[]);
    m.get(e[0]).push(e[1]); m.get(e[1]).push(e[0]); }
  return m;
}
export function components(verts,edges){
  const m=adj(verts,edges), seen=new Set(); let n=0;
  for(const v of verts){ if(seen.has(v))continue; n++;
    const q=[v]; seen.add(v);
    while(q.length){ const x=q.pop(); for(const y of m.get(x)||[])
      if(!seen.has(y)){seen.add(y);q.push(y);} } }
  return n;
}
export function dist(edges,u,v){
  const verts=[...new Set(edges.join('').split(''))];
  const m=adj(verts,edges), d=new Map([[u,0]]), q=[u];
  while(q.length){ const x=q.shift();
    if(x===v) return d.get(x);
    for(const y of m.get(x)||[]) if(!d.has(y)){d.set(y,d.get(x)+1);q.push(y);} }
  return null;
}
export function isBipartite(verts,edges){
  const m=adj(verts,edges), color=new Map();
  for(const s of verts){ if(color.has(s))continue; color.set(s,0); const q=[s];
    while(q.length){ const x=q.shift();
      for(const y of m.get(x)||[]){
        if(!color.has(y)){color.set(y,color.get(x)^1);q.push(y);}
        else if(color.get(y)===color.get(x)) return false; } } }
  return true;
}
export function genCap27(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['degree','path','components','tree','bipartite','complement'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  const shuffle=a=>{ a=[...a]; for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
  const vertsOf=n=>LETTERS.slice(0,n).split('');
  const sampleEdges=(verts,k)=>shuffle(allEdges(verts)).slice(0,k).sort();
  // Random spanning tree edges over verts (Prüfer-free: attach each new vertex).
  const treeEdges=verts=>{ const es=[];
    for(let i=1;i<verts.length;i++) es.push([verts[i],verts[ri(0,i-1)]].sort().join(''));
    return es.sort(); };
  const fmtE=es=>es.length?es.join(', '):'none';
  const fmtV=vs=>vs.join(', ');
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    let text, truth;
    if(kind==='degree'){
      const verts=vertsOf(ri(4,7));
      const edges=sampleEdges(verts,ri(2,Math.min(10,allEdges(verts).length)));
      const ends=[...new Set(edges.join('').split(''))].sort();
      const V=pick(ends);
      const deg=edges.filter(e=>e.includes(V)).length;
      truth=String(deg);
      let claim=truth;
      if(!consistent){
        const firstDeg=edges.filter(e=>e.includes(ends[0])).length;
        claim=String(pick([edges.length,deg+1,deg-1,firstDeg,ends.length,2*deg]));
      }
      if(claim===truth) claim=String(deg+2);
      text=form==='T1'?`the degree of vertex ${V} in the graph with edges ${fmtE(edges)} equals ${claim}`
        :`degree of vertex ${V} in graph with edges ${fmtE(edges)} = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='path'){
      const verts=vertsOf(ri(4,8));
      // Connected: spanning tree + extra edges, cap 12.
      const base=treeEdges(verts);
      const rest=shuffle(allEdges(verts).filter(e=>!base.includes(e)));
      const extra=ri(0,Math.min(12-base.length,rest.length));
      const edges=[...base,...rest.slice(0,extra)].sort();
      let U=pick(verts), V=pick(verts);
      if(U===V) V=verts[(verts.indexOf(U)+1)%verts.length];
      const d=dist(edges,U,V);
      truth=String(d);
      let claim=truth;
      if(!consistent) claim=String(pick([d+1,d-1,edges.length,verts.length,
        Math.abs(U.charCodeAt(0)-V.charCodeAt(0)),1]));
      if(claim===truth) claim=String(d+2);
      text=form==='T1'?`the shortest path length from ${U} to ${V} in the graph with edges ${fmtE(edges)} equals ${claim}`
        :`shortest path length from ${U} to ${V} in graph with edges ${fmtE(edges)} = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='components'){
      const verts=vertsOf(ri(4,8));
      const edges=sampleEdges(verts,ri(1,Math.min(12,allEdges(verts).length)));
      const n=components(verts,edges);
      truth=String(n);
      let claim=truth;
      if(!consistent){
        const touched=new Set(edges.join('').split(''));
        const isolated=verts.filter(v=>!touched.has(v)).length;
        claim=String(pick([n+1,n-1,verts.length,edges.length,isolated,1]));
      }
      if(claim===truth) claim=String(n+2);
      text=form==='T1'?`the number of connected components in the graph with vertices ${fmtV(verts)} and edges ${fmtE(edges)} equals ${claim}`
        :`number of connected components in graph with vertices ${fmtV(verts)} and edges ${fmtE(edges)} = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='tree'){
      const verts=vertsOf(ri(3,8));
      const wantTree=(t>>1)%2===0; // alternate construction class, disclosed
      let edges;
      if(wantTree) edges=treeEdges(verts);
      else {
        const cls=ri(0,2);
        if(cls===0){ // connected with a cycle: tree + extra edge (needs v>=3)
          const base=treeEdges(verts);
          const rest=allEdges(verts).filter(e=>!base.includes(e));
          edges=rest.length?[...base,pick(rest)].sort():base;
        } else if(cls===1){ // disconnected with v-1 edges: tree on v-1 verts + isolated, plus cycle edge if possible
          const sub=verts.slice(0,-1);
          edges=treeEdges(sub);
          const rest=allEdges(sub).filter(e=>!edges.includes(e));
          if(rest.length) edges=[...edges,pick(rest)].sort();
        } else { // forest: tree minus an edge
          edges=treeEdges(verts).slice(1);
          if(!edges.length) edges=sampleEdges(verts,1);
        }
      }
      const isTree=components(verts,edges)===1 && edges.length===verts.length-1;
      truth=isTree?'yes':'no';
      const claim=consistent?truth:(truth==='yes'?'no':'yes');
      text=form==='T1'?`the graph with vertices ${fmtV(verts)} and edges ${fmtE(edges)} is a tree: ${claim}`
        :`graph with vertices ${fmtV(verts)} and edges ${fmtE(edges)} is a tree = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='bipartite'){
      const verts=vertsOf(ri(3,8));
      const wantBip=(t>>1)%2===0;
      let edges;
      if(wantBip){
        // Random 2-coloring, sample cross edges only.
        let left,right;
        do{ left=verts.filter(()=>rand()<0.5); right=verts.filter(v=>!left.includes(v)); }
        while(!left.length||!right.length);
        const cross=[];
        for(const a of left) for(const b of right) cross.push([a,b].sort().join(''));
        edges=shuffle(cross).slice(0,ri(2,Math.min(12,cross.length))).sort();
        if(edges.length<2) edges=shuffle(cross).slice(0,Math.min(2,cross.length)).sort();
      } else {
        // Odd cycle on first 3/5 verts + optional extra edges.
        const cycLen=verts.length>=5&&rand()<0.5?5:3;
        const cyc=verts.slice(0,cycLen);
        const es=new Set();
        for(let i=0;i<cycLen;i++) es.add([cyc[i],cyc[(i+1)%cycLen]].sort().join(''));
        const rest=shuffle(allEdges(verts).filter(e=>!es.has(e)));
        const extra=ri(0,Math.min(12-es.size,rest.length));
        rest.slice(0,extra).forEach(e=>es.add(e));
        edges=[...es].sort();
      }
      const bip=isBipartite(verts,edges);
      truth=bip?'yes':'no';
      const claim=consistent?truth:(truth==='yes'?'no':'yes');
      text=form==='T1'?`the graph with vertices ${fmtV(verts)} and edges ${fmtE(edges)} is bipartite: ${claim}`
        :`graph with vertices ${fmtV(verts)} and edges ${fmtE(edges)} is bipartite = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    // complement
    const verts=vertsOf(ri(4,8));
    const maxE=Math.min(12,allEdges(verts).length);
    const edges=sampleEdges(verts,ri(0,maxE));
    const v=verts.length, e=edges.length;
    const N=v*(v-1)/2-e;
    truth=String(N);
    let claim=truth;
    if(!consistent) claim=String(pick([e,v*(v-1),v*v-e,N+1,N-1,v-e]));
    if(claim===truth) claim=String(N+2);
    text=form==='T1'?`the number of edges in the complement of the graph with vertices ${fmtV(verts)} and edges ${fmtE(edges)} equals ${claim}`
      :`number of edges in complement of graph with vertices ${fmtV(verts)} and edges ${fmtE(edges)} = ${claim}`;
    tasks.push({text,consistent:claim===truth,truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap26.js').check; system='arena-cap26@d9ae9738'; }
  else { checkFn=require('../app/arena-cap27.js').check; system='arena-cap27'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap27(seed,n,form));
  console.log(JSON.stringify({cap:'cap27',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
