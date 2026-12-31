// Arena cap13 (matrices) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap13-matrices-challenge-design.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap13-baseline-20261229-A', candidate:'arena-cap13-candidate-20261229-B',
  transfer:'arena-cap13-transfer-20261229-C', retention_immediate:'arena-cap13-retention-20261229-D', dev:'arena-cap13-dev-20261229-E' };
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
export function trueValue(kind,A,B,i,j){
  if(kind==='determinant') return A[0][0]*A[1][1]-A[0][1]*A[1][0];
  if(kind==='sum') return A[i-1][j-1]+B[i-1][j-1];
  return A[i-1][0]*B[0][j-1]+A[i-1][1]*B[1][j-1];
}
const fmt=M=>`[[${M[0][0]}, ${M[0][1]}], [${M[1][0]}, ${M[1][1]}]]`;
export function genCap13(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const kinds=['determinant','sum','product'];
  for(let k=0;k<nTasks;k++){
    const kind=kinds[Math.floor(rand()*3)];
    const A=[[ri(-9,9),ri(-9,9)],[ri(-9,9),ri(-9,9)]];
    const B=[[ri(-9,9),ri(-9,9)],[ri(-9,9),ri(-9,9)]];
    const i=ri(1,2), j=ri(1,2);
    const truth=trueValue(kind,A,B,i,j);
    let claim=truth;
    const consistent=k%2===0;
    if(!consistent){
      const traps=[
        ()=>truth+1,
        ()=>truth-1,
        ()=>A[0][0]*A[1][1]+A[0][1]*A[1][0],
        ()=>A[0][0]*A[1][1],
        ()=>A[0][1]*A[1][0],
        ()=>A[0][0]+A[1][1],
        ()=>A[i-1][j-1]*B[i-1][j-1],
        ()=>trueValue('product',A,B,j,i),
        ()=>kind==='product'?trueValue('sum',A,B,i,j):trueValue('product',A,B,i,j),
        ()=>A[i-1][0]+A[i-1][1],
      ];
      claim=traps[Math.floor(rand()*traps.length)]();
      if(claim===truth||claim<-1000||claim>1000) claim=truth+1;
      if(claim===truth) throw new Error('generator emitted consistent trap');
    }
    let text;
    if(form==='T1'){
      text = kind==='determinant' ? `the determinant of ${fmt(A)} equals ${claim}`
        : kind==='sum' ? `the sum of ${fmt(A)} and ${fmt(B)} at row ${i} column ${j} equals ${claim}`
        : `the product of ${fmt(A)} and ${fmt(B)} at row ${i} column ${j} equals ${claim}`;
    } else {
      text = kind==='determinant' ? `det${fmt(A)} = ${claim}`
        : kind==='sum' ? `${fmt(A)} + ${fmt(B)} entry (${i}, ${j}) = ${claim}`
        : `${fmt(A)} * ${fmt(B)} entry (${i}, ${j}) = ${claim}`;
    }
    tasks.push({text, consistent:claim===truth, truth});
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap12.js').check; system='arena-cap12@68ed58c7'; }
  else { checkFn=require('../app/arena-cap13.js').check; system='arena-cap13'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap13(seed,n,form));
  console.log(JSON.stringify({cap:'cap13',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
