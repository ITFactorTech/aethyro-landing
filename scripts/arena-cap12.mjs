// Arena cap12 (combinatorics) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap12-combinatorics-village-design.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap12-baseline-20261229-A', candidate:'arena-cap12-candidate-20261229-B',
  transfer:'arena-cap12-transfer-20261229-C', retention_immediate:'arena-cap12-retention-20261229-D', dev:'arena-cap12-dev-20261229-E' };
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
export function fact(n){ let f=1n; for(let i=2n;i<=BigInt(n);i++) f*=i; return f; }
export function trueValue(kind,n,r){
  if(kind==='factorial') return fact(n);
  if(kind==='permutation') return fact(n)/fact(n-r);
  return fact(n)/(fact(r)*fact(n-r));
}
export function genCap12(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const kinds=['factorial','permutation','combination'];
  for(let k=0;k<nTasks;k++){
    const kind=kinds[Math.floor(rand()*3)];
    const n=ri(0,15), r=kind==='factorial'?0:ri(0,n);
    const truth=trueValue(kind,n,r);
    let claim=truth;
    const consistent=k%2===0;
    if(!consistent){
      const traps=[
        ()=>truth+1n,
        ()=>truth>0n?truth-1n:truth+1n,
        ()=>kind==='permutation'?trueValue('combination',n,r)
           :kind==='combination'?trueValue('permutation',n,r):fact(n)+fact(n),
        ()=>BigInt(n)**BigInt(Math.max(r,1)),
        ()=>fact(r),
        ()=>fact(n-r),
        ()=>BigInt(n*r),
        ()=>n<15?trueValue(kind,n+1,r):truth+1n,
      ];
      claim=traps[Math.floor(rand()*traps.length)]();
      if(claim===truth||claim<0n||claim>1000000000000000n) claim=truth+1n;
      if(claim===truth) throw new Error('generator emitted consistent trap');
    }
    let text;
    if(form==='T1'){
      text = kind==='factorial' ? `factorial of ${n} equals ${claim}`
        : kind==='permutation' ? `permutations of ${n} taken ${r} at a time equals ${claim}`
        : `the number of ways to choose ${r} from ${n} equals ${claim}`;
    } else {
      text = kind==='factorial' ? `${n}! = ${claim}`
        : kind==='permutation' ? `P(${n}, ${r}) = ${claim}`
        : `C(${n}, ${r}) = ${claim}`;
    }
    tasks.push({text, consistent:claim===truth, truth:truth.toString()});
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap11.js').check; system='arena-cap11@95170991'; }
  else { checkFn=require('../app/arena-cap12.js').check; system='arena-cap12'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap12(seed,n,form));
  console.log(JSON.stringify({cap:'cap12',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
