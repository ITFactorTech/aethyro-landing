// Arena cap20 linear-inequalities pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-compose4-cap20-inequalities.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap20-baseline-20261229-B', candidate:'arena-cap20-candidate-20261229-C',
  transfer:'arena-cap20-transfer-20261229-T', retention_immediate:'arena-cap20-retention-20261229-R' };
const OPS=['<','<=','>','>='];
const WORD={'<':'less than','<=':'at most','>':'greater than','>=':'at least'};
const flip=op=>({'<':'>','<=':'>=','>':'<','>=':'<='}[op]);
const strictSwap=op=>({'<':'<=','<=':'<','>':'>=','>=':'>'}[op]);
export function genCap20(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const traps=['no-flip','reverse','strictness','off-by-one','bound-sign'];
  for(let t=0;t<nTasks;t++){
    let a=1+Math.floor(rand()*9); if(rand()<0.5)a=-a;
    const b=Math.floor(rand()*41)-20;
    const k=Math.floor(rand()*61)-30;
    const op=OPS[Math.floor(rand()*4)];
    const c=a*k+b;
    const trueOp=a<0?flip(op):op;
    const consistent=t%2===0;
    let claimOp=trueOp, claimK=k;
    if(!consistent){
      const trap=traps[Math.floor(rand()*traps.length)];
      if(trap==='no-flip') claimOp=a<0?op:flip(trueOp);
      else if(trap==='reverse') claimOp=flip(trueOp);
      else if(trap==='strictness') claimOp=strictSwap(trueOp);
      else if(trap==='off-by-one') claimK=k+(rand()<0.5?1:-1);
      else { claimK=-k; if(claimK===k)claimK=k+1; }
    }
    const isCons=claimOp===trueOp&&claimK===k;
    if(isCons!==consistent) throw new Error('generator consistency mismatch cap20');
    const lhs=form==='T1'
      ?`${a}x ${b<0?'minus '+Math.abs(b):'plus '+b} ${WORD[op]} ${c}`
      :`${a===1?'x':a===-1?'-x':a+'x'} ${b<0?'- '+Math.abs(b):'+ '+b} ${op} ${c}`;
    const text=form==='T1'
      ?`the solution of ${lhs} is x ${WORD[claimOp]} ${claimK}`
      :`${lhs} solution x ${claimOp} ${claimK}`;
    tasks.push({text,consistent,truth:`x ${trueOp} ${k}`});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-compose4.js').check; system='arena-compose4@636a7096'; }
  else { checkFn=require('../app/arena-cap20.js').check; system='arena-cap20'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap20(seed,n,form));
  console.log(JSON.stringify({cap:'cap20',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
