// Arena cap5 (one-step linear equation) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap5-linear-equation.md
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap5-baseline-20261229-A', candidate:'arena-cap5-candidate-20261229-B2',
  transfer:'arena-cap5-transfer-20261229-C2', retention_immediate:'arena-cap5-retention-20261229-D2', dev:'arena-cap5-dev-20261229-E' };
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
export function genCap5(seedStr,n,form){
  const rand=rng(seedStr), tasks=[], ops=['add','sub','mul','div'];
  for(let k=0;k<n;k++){
    const op=ops[Math.floor(rand()*4)];
    const x=-50+Math.floor(rand()*151);            // true solution [-50,100]
    let a,b;
    if(op==='add'){ a=1+Math.floor(rand()*99); b=x+a; }
    else if(op==='sub'){ a=1+Math.floor(rand()*99); b=x-a; }
    else if(op==='mul'){ a=2+Math.floor(rand()*49); b=a*x; }
    else { a=2+Math.floor(rand()*49); b=x; }        // x/a=b  => true x = a*b; reset below
    let trueX=x;
    if(op==='div'){ trueX=a*b; if(trueX>2500||trueX<-500){ b=Math.trunc(x/a); trueX=a*b; } }
    const consistent=k%2===0; let c=trueX;
    if(!consistent){
      let traps;
      if(op==='add') traps=[b+a, b-a+1, trueX+10, -trueX];
      else if(op==='sub') traps=[b-a, b+a+1, trueX-10, -trueX];
      else if(op==='mul') traps=[b*a, trueX+1, -trueX, b-a];
      else traps=[Math.trunc(b/a), trueX+ a, -trueX, b+a];
      c=traps[Math.floor(rand()*traps.length)];
      if(c===trueX||c>5000||c<-5000) c=trueX+1; // scope clamp (iter.2 amendment)
    }
    let text;
    if(form==='T1'){
      if(op==='add') text=`x plus ${a} equals ${b}, x equals ${c}`;
      else if(op==='sub') text=`x minus ${a} equals ${b}, x equals ${c}`;
      else if(op==='mul') text=`${a} times x equals ${b}, x equals ${c}`;
      else text=`x divided by ${a} equals ${b}, x equals ${c}`;
    } else {
      if(op==='add') text=`x + ${a} = ${b}, x = ${c}`;
      else if(op==='sub') text=`x - ${a} = ${b}, x = ${c}`;
      else if(op==='mul') text=`${a}x = ${b}, x = ${c}`;
      else text=`x / ${a} = ${b}, x = ${c}`;
    }
    tasks.push({text, consistent: c===trueX, truth:trueX});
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap4.js').check; system='arena-cap4@657c404f'; }
  else { checkFn=require('../app/arena-cap5.js').check; system='arena-cap5'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap5(seed,n,form));
  console.log(JSON.stringify({cap:'cap5',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
