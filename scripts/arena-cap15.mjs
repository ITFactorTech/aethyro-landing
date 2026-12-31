// Arena cap15 (vectors) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap15-vectors-seasons-design.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap15-baseline2-20261229-B', candidate:'arena-cap15-candidate2-20261229-C',
  transfer:'arena-cap15-transfer2-20261229-T', retention_immediate:'arena-cap15-retention2-20261229-R', dev:'arena-cap15-dev-20261229-D' };
export const TCAP = [
  { name:'fully_completed', kind:'floor', threshold:0.90 },
  { name:'correct_pass', kind:'floor', threshold:0.90 },
  { name:'completion', kind:'floor', threshold:0.95 },
  { name:'wrong_pass', kind:'ceiling', threshold:0.01 },
  { name:'abstention', kind:'ceiling', threshold:0.05 },
  { name:'coverage', kind:'floor', threshold:0.95 },
];
function rng(seedStr){ let h=crypto.createHash('sha256').update(seedStr).digest(), i=0;
  return ()=>{ if(i>=h.length-4){h=crypto.createHash('sha256').update(h).digest();i=0;}
    const v=h.readUInt32BE(i); i+=4; return v/4294967296; }; }
const V=(x,y)=>`(${x}, ${y})`;
export function genCap15(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const comp=()=>Math.floor(rand()*19)-9;
  const scal=()=>{ let k=0; while(k===0) k=Math.floor(rand()*11)-5; return k; };
  const ops=['dot','add','scale','mag2'];
  for(let t=0;t<nTasks;t++){
    const op=ops[Math.floor(rand()*4)];
    const a=comp(),b=comp(),c=comp(),d=comp(),k=scal();
    let truth, render;
    if(op==='dot'){ truth=a*c+b*d;
      render=claim=>form==='T1'?`the dot product of ${V(a,b)} and ${V(c,d)} equals ${claim}`
                               :`${V(a,b)} dot ${V(c,d)} = ${claim}`; }
    else if(op==='add'){ truth=[a+c,b+d];
      render=claim=>form==='T1'?`the sum of ${V(a,b)} and ${V(c,d)} equals ${V(claim[0],claim[1])}`
                               :`${V(a,b)} + ${V(c,d)} = ${V(claim[0],claim[1])}`; }
    else if(op==='scale'){ truth=[k*a,k*b];
      render=claim=>form==='T1'?`${k} times ${V(a,b)} equals ${V(claim[0],claim[1])}`
                               :`${k} * ${V(a,b)} = ${V(claim[0],claim[1])}`; }
    else { truth=a*a+b*b;
      render=claim=>form==='T1'?`the squared magnitude of ${V(a,b)} equals ${claim}`
                               :`|${V(a,b)}|^2 = ${claim}`; }
    const isVec=Array.isArray(truth);
    const eq=(x,y)=>isVec?(x[0]===y[0]&&x[1]===y[1]):x===y;
    let claim=truth;
    const consistent=t%2===0;
    if(!consistent){
      let traps;
      if(op==='dot') traps=[()=>a*d+b*c, ()=>-truth, ()=>truth+1, ()=>(a+c)*(b+d), ()=>a*c-b*d];
      else if(op==='add') traps=[()=>[a-c,b-d], ()=>[truth[1],truth[0]], ()=>[truth[0]+1,truth[1]], ()=>[-truth[0],-truth[1]]];
      else if(op==='scale') traps=[()=>[k*a,b], ()=>[a,k*b], ()=>[truth[1],truth[0]], ()=>[-truth[0],-truth[1]], ()=>[truth[0]+k,truth[1]]];
      else traps=[()=>Math.abs(a)+Math.abs(b), ()=>(a+b)*(a+b), ()=>truth+1, ()=>a*a-b*b, ()=>2*a*b];
      claim=traps[Math.floor(rand()*traps.length)]();
      if(eq(claim,truth)) claim=isVec?[truth[0]+1,truth[1]]:truth+1;
      if(eq(claim,truth)) throw new Error('generator emitted consistent trap');
    }
    tasks.push({text:render(claim), consistent:eq(claim,truth), truth});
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap14.js').check; system='arena-cap14@1647fa78'; }
  else { checkFn=require('../app/arena-cap15.js').check; system='arena-cap15'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap15(seed,n,form));
  console.log(JSON.stringify({cap:'cap15',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
