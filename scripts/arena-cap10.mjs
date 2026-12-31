// Arena cap10 (sequences) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-custody-rehearsal-cap10-sequences.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap10-baseline-20261229-A', candidate:'arena-cap10-candidate-20261229-B',
  transfer:'arena-cap10-transfer-20261229-C', retention_immediate:'arena-cap10-retention-20261229-D', dev:'arena-cap10-dev-20261229-E' };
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
export function truthSeq(kind,a,x,n){
  if(kind==='arith_term') return a+(n-1)*x;
  if(kind==='arith_sum') return n*(2*a+(n-1)*x)/2;
  if(kind==='geo_term') return a*Math.pow(x,n-1);
  return a*(Math.pow(x,n)-1)/(x-1); // geo_sum
}
export function genCap10(seedStr,n,form){
  const rand=rng(seedStr), tasks=[];
  const kinds=['arith_term','geo_term','arith_sum','geo_sum'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  for(let k=0;k<n;k++){
    const kind=kinds[Math.floor(rand()*4)];
    const a=ri(1,20);
    const x=kind.startsWith('arith')?ri(1,15):ri(2,5);
    const cnt=kind.endsWith('_sum')?ri(1,10):ri(1,12);
    const truth=truthSeq(kind,a,x,cnt);
    let claim;
    const consistent=k%2===0;
    if(consistent){ claim=truth; }
    else {
      const last=kind.startsWith('arith')?a+(cnt-1)*x:a*Math.pow(x,cnt-1);
      const traps=[
        kind==='arith_term'?a+cnt*x:kind==='geo_term'?a*Math.pow(x,cnt):cnt*a, // off-by-one / n*a
        kind.endsWith('_sum')?cnt*last:truthSeq(kind,a,x,Math.max(1,cnt-1)),   // n*last / prev term
        kind.endsWith('_sum')?last:truthSeq(kind.replace('_term','_sum'),a,x,Math.min(cnt,10)), // term-for-sum
        truth+1, truth-1,
      ];
      claim=traps[Math.floor(rand()*traps.length)];
      if(claim===truth||claim<0||claim>999999999999) claim=truth+1;
      if(claim===truth) throw new Error('generator emitted consistent trap: '+kind);
    }
    let text;
    if(form==='T1'){
      if(kind==='arith_term') text=`term ${cnt} of arithmetic sequence starting ${a} difference ${x} equals ${claim}`;
      else if(kind==='geo_term') text=`term ${cnt} of geometric sequence starting ${a} ratio ${x} equals ${claim}`;
      else if(kind==='arith_sum') text=`sum of first ${cnt} terms of arithmetic sequence starting ${a} difference ${x} equals ${claim}`;
      else text=`sum of first ${cnt} terms of geometric sequence starting ${a} ratio ${x} equals ${claim}`;
    } else {
      if(kind==='arith_term') text=`arithmetic sequence first ${a} difference ${x} term ${cnt} = ${claim}`;
      else if(kind==='geo_term') text=`geometric sequence first ${a} ratio ${x} term ${cnt} = ${claim}`;
      else if(kind==='arith_sum') text=`arithmetic sum first ${a} difference ${x} terms ${cnt} = ${claim}`;
      else text=`geometric sum first ${a} ratio ${x} terms ${cnt} = ${claim}`;
    }
    tasks.push({text, consistent:claim===truth, truth:String(truth)});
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap9.js').check; system='arena-cap9@fe4b3912'; }
  else { checkFn=require('../app/arena-cap10.js').check; system='arena-cap10'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap10(seed,n,form));
  console.log(JSON.stringify({cap:'cap10',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
