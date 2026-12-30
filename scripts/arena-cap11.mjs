// Arena cap11 (logarithms) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-proof-card-cap11-logarithms.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap11-baseline-20261229-A', candidate:'arena-cap11-candidate-20261229-B',
  transfer:'arena-cap11-transfer-20261229-C', retention_immediate:'arena-cap11-retention-20261229-D', dev:'arena-cap11-dev-20261229-E' };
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
export function consistentLog(b,x,y){ return y>=0 && BigInt(b)**BigInt(y)===BigInt(x); }
export function genCap11(seedStr,n,form){
  const rand=rng(seedStr), tasks=[];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  for(let k=0;k<n;k++){
    let b,e,x;
    do { b=ri(2,10); e=ri(0,6); x=Math.pow(b,e); } while(x>2000000);
    let claim=e, arg=x;
    const consistent=k%2===0;
    if(!consistent){
      const traps=[
        ()=>{ claim=e+1; },
        ()=>{ claim=e-1; },
        ()=>{ claim=b; },
        ()=>{ claim=Math.min(20,e*b); },
        ()=>{ if(e>0) claim=-1; else claim=e+1; },
        ()=>{ arg=x+1; claim=e; },
        ()=>{ arg=x*b; claim=e; },
        ()=>{ if(e>=1){ arg=x/b; claim=e; } else claim=e+1; },
      ];
      traps[Math.floor(rand()*traps.length)]();
      if(consistentLog(b,arg,claim)||arg<1||arg>2000000||claim<-5||claim>20){ arg=x; claim=e+1; }
      if(consistentLog(b,arg,claim)) throw new Error('generator emitted consistent trap');
    }
    let text;
    if(form==='T1'){
      text = rand()<0.5
        ? `logarithm base ${b} of ${arg} equals ${claim}`
        : `the logarithm of ${arg} to base ${b} equals ${claim}`;
    } else if(b===10 && rand()<0.5){
      text=`log10 ${arg} = ${claim}`;
    } else {
      text=`log base ${b} of ${arg} = ${claim}`;
    }
    tasks.push({text, consistent:consistentLog(b,arg,claim), truth:String(e)});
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap10.js').check; system='arena-cap10@81a1a8be'; }
  else { checkFn=require('../app/arena-cap11.js').check; system='arena-cap11'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap11(seed,n,form));
  console.log(JSON.stringify({cap:'cap11',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
