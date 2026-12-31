// Arena cap17 (sets) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap17-sets-composition.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap17-baseline-20261229-B', candidate:'arena-cap17-candidate-20261229-C',
  transfer:'arena-cap17-transfer-20261229-T', retention_immediate:'arena-cap17-retention-20261229-R', dev:'arena-cap17-dev-20261229-D' };
export const TCAP = [
  { name:'fully_completed', kind:'floor', threshold:0.90 },
  { name:'correct_pass', kind:'floor', threshold:0.90 },
  { name:'completion', kind:'floor', threshold:0.95 },
  { name:'wrong_pass', kind:'ceiling', threshold:0.01 },
  { name:'abstention', kind:'ceiling', threshold:0.05 },
  { name:'coverage', kind:'floor', threshold:0.95 },
];
export function rng(seedStr){ let h=crypto.createHash('sha256').update(seedStr).digest(), i=0;
  return ()=>{ if(i>=h.length-4){h=crypto.createHash('sha256').update(h).digest();i=0;}
    const v=h.readUInt32BE(i); i+=4; return v/4294967296; }; }
export const fmtSet=s=>'{' + [...s].sort((a,b)=>a-b).join(', ') + '}';
const eqSet=(a,b)=>a.size===b.size&&[...a].every(x=>b.has(x));
export function genCap17(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const drawSet=()=>{ const s=new Set(); for(let e=0;e<=9;e++) if(rand()<0.4)s.add(e); return s; };
  const ops=['union','intersect','minus','cardinality','subset'];
  for(let t=0;t<nTasks;t++){
    const op=ops[Math.floor(rand()*5)];
    const A=drawSet(), B=drawSet();
    let truth, render;
    if(op==='union'){ truth=new Set([...A,...B]);
      render=c=>form==='T1'?`the union of ${fmtSet(A)} and ${fmtSet(B)} equals ${fmtSet(c)}`
                           :`${fmtSet(A)} union ${fmtSet(B)} = ${fmtSet(c)}`; }
    else if(op==='intersect'){ truth=new Set([...A].filter(x=>B.has(x)));
      render=c=>form==='T1'?`the intersection of ${fmtSet(A)} and ${fmtSet(B)} equals ${fmtSet(c)}`
                           :`${fmtSet(A)} intersect ${fmtSet(B)} = ${fmtSet(c)}`; }
    else if(op==='minus'){ truth=new Set([...A].filter(x=>!B.has(x)));
      render=c=>form==='T1'?`the difference of ${fmtSet(A)} and ${fmtSet(B)} equals ${fmtSet(c)}`
                           :`${fmtSet(A)} minus ${fmtSet(B)} = ${fmtSet(c)}`; }
    else if(op==='cardinality'){ truth=A.size;
      render=c=>form==='T1'?`the cardinality of ${fmtSet(A)} equals ${c}`
                           :`|${fmtSet(A)}| = ${c}`; }
    else { truth=[...A].every(x=>B.has(x));
      render=c=>form==='T1'?`${fmtSet(A)} is a subset of ${fmtSet(B)}: ${c}`
                           :`${fmtSet(A)} subset of ${fmtSet(B)} = ${c}`; }
    const isSet=truth instanceof Set;
    const eq=(x,y)=>isSet?eqSet(x,y):x===y;
    let claim=truth;
    const consistent=t%2===0;
    if(!consistent){
      let traps;
      if(op==='union') traps=[()=>new Set([...A].filter(x=>B.has(x))),
        ()=>new Set([...A].filter(x=>!B.has(x)).concat([...B].filter(x=>!A.has(x)))),
        ()=>new Set([...truth,10]), ()=>{const s=new Set(truth);s.delete([...s][0]);return s;}];
      else if(op==='intersect') traps=[()=>new Set([...A,...B]),
        ()=>new Set([...A].filter(x=>!B.has(x))), ()=>new Set([...truth,10]),
        ()=>{const s=new Set(truth);s.delete([...s][0]);return s;}];
      else if(op==='minus') traps=[()=>new Set([...B].filter(x=>!A.has(x))),
        ()=>new Set([...A,...B]), ()=>new Set(A), ()=>new Set([...truth,10])];
      else if(op==='cardinality') traps=[()=>truth+1, ()=>truth-1, ()=>A.size+B.size, ()=>10-A.size];
      else traps=[()=>!truth];
      claim=traps[Math.floor(rand()*traps.length)]();
      if(eq(claim,truth)){
        if(isSet){ claim=new Set(truth); claim.has(0)?claim.delete(0):claim.add(0); }
        else if(typeof truth==='boolean') claim=!truth;
        else claim=truth+1;
      }
      if(eq(claim,truth)) throw new Error('generator emitted consistent trap');
      if(op==='cardinality'&&claim<0) claim=truth+1;
    }
    tasks.push({text:render(claim), consistent:eq(claim,truth), truth:isSet?fmtSet(truth):truth});
  }
  return tasks;
}
export function score(checkFn,tasks){
  const c={n:tasks.length,fully_completed:0,correct_pass:0,completed:0,wrong_pass:0,abstained:0};
  for(const t of tasks){ const v=checkFn(t.text).verdict;
    const correct=(t.consistent&&v==='ANSWER')||(!t.consistent&&v==='REJECT');
    if(v==='ABSTAIN')c.abstained++; else c.completed++;
    if(correct){c.fully_completed++;c.correct_pass++;}
    if(!t.consistent&&v==='ANSWER')c.wrong_pass++; }
  const mets=ledger.metrics(c);
  return {counts:c,metrics:mets,determination:ledger.determine(TCAP,mets)};
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap16.js').check; system='arena-cap16@2f391754'; }
  else { checkFn=require('../app/arena-cap17.js').check; system='arena-cap17'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap17(seed,n,form));
  console.log(JSON.stringify({cap:'cap17',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
