// Arena cap16 (complex numbers) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap16-complex-numbers-adversarial-council-design.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap16-baseline-20261229-B', candidate:'arena-cap16-candidate-20261229-C',
  transfer:'arena-cap16-transfer-20261229-T', retention_immediate:'arena-cap16-retention-20261229-R', dev:'arena-cap16-dev-20261229-D' };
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
const C=(x,y)=>`(${x} ${y<0?'-':'+'} ${Math.abs(y)}i)`;
export function genCap16(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const comp=()=>Math.floor(rand()*19)-9;
  const ops=['add','mul','conj','mod2'];
  for(let t=0;t<nTasks;t++){
    const op=ops[Math.floor(rand()*4)];
    const a=comp(),b=comp(),c=comp(),d=comp();
    let truth, render;
    if(op==='add'){ truth=[a+c,b+d];
      render=claim=>form==='T1'?`the sum of ${C(a,b)} and ${C(c,d)} equals ${C(claim[0],claim[1])}`
                               :`${C(a,b)} + ${C(c,d)} = ${C(claim[0],claim[1])}`; }
    else if(op==='mul'){ truth=[a*c-b*d,a*d+b*c];
      render=claim=>form==='T1'?`the product of ${C(a,b)} and ${C(c,d)} equals ${C(claim[0],claim[1])}`
                               :`${C(a,b)} * ${C(c,d)} = ${C(claim[0],claim[1])}`; }
    else if(op==='conj'){ truth=[a,-b];
      render=claim=>form==='T1'?`the conjugate of ${C(a,b)} equals ${C(claim[0],claim[1])}`
                               :`conj${C(a,b)} = ${C(claim[0],claim[1])}`; }
    else { truth=a*a+b*b;
      render=claim=>form==='T1'?`the squared modulus of ${C(a,b)} equals ${claim}`
                               :`|${C(a,b)}|^2 = ${claim}`; }
    const isVec=Array.isArray(truth);
    const eq=(x,y)=>isVec?(x[0]===y[0]&&x[1]===y[1]):x===y;
    let claim=truth;
    const consistent=t%2===0;
    if(!consistent){
      let traps;
      if(op==='add') traps=[()=>[a-c,b-d], ()=>[truth[1],truth[0]], ()=>[truth[0]+1,truth[1]], ()=>[-truth[0],-truth[1]]];
      else if(op==='mul') traps=[()=>[a*c,b*d], ()=>[a*c+b*d,a*d+b*c], ()=>[truth[0],-truth[1]], ()=>[truth[1],truth[0]], ()=>[truth[0]+1,truth[1]]];
      else if(op==='conj') traps=[()=>[a,b], ()=>[-a,-b], ()=>[-a,b], ()=>[truth[1],truth[0]]];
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap15.js').check; system='arena-cap15@5ac768b0'; }
  else { checkFn=require('../app/arena-cap16.js').check; system='arena-cap16'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap16(seed,n,form));
  console.log(JSON.stringify({cap:'cap16',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
