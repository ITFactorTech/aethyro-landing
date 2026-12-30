// Arena cap18 (propositional logic) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-compose2-cap18-logic.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap18-baseline-20261229-B', candidate:'arena-cap18-candidate-20261229-C',
  transfer:'arena-cap18-transfer-20261229-T', retention_immediate:'arena-cap18-retention-20261229-R' };
const OPS=[
  {sym:'&&', word:'and', fn:(p,q)=>p&&q},
  {sym:'||', word:'or', fn:(p,q)=>p||q},
  {sym:'->', word:'implies', fn:(p,q)=>!p||q},
  {sym:'<->', word:'if and only if', fn:(p,q)=>p===q},
  {sym:'^', word:'exclusive or', fn:(p,q)=>p!==q},
  {sym:'not', word:'not', fn:(p)=>!p},
];
export function genCap18(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  for(let t=0;t<nTasks;t++){
    const op=OPS[Math.floor(rand()*6)];
    const p=rand()<0.5, q=rand()<0.5;
    const truth=op.fn(p,q);
    const consistent=t%2===0;
    const claim=consistent?truth:!truth;
    let text;
    if(op.sym==='not'){
      text=form==='T1'?`p is ${p}, so not p is ${claim}`:`p=${p}: not p = ${claim}`;
    } else if(form==='T1'){
      text=`p is ${p} and q is ${q}, so p ${op.word} q is ${claim}`;
    } else {
      text=`p=${p}, q=${q}: p ${op.sym} q = ${claim}`;
    }
    tasks.push({text,consistent,truth:String(truth)});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-compose2.js').check; system='arena-compose2'; }
  else { checkFn=require('../app/arena-cap18.js').check; system='arena-cap18'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap18(seed,n,form));
  console.log(JSON.stringify({cap:'cap18',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
