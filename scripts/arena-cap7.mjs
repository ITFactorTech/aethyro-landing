// Arena cap7 (geometry) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap7-geometry.md
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap7-baseline-20261229-A', candidate:'arena-cap7-candidate-20261229-B',
  transfer:'arena-cap7-transfer-20261229-C', retention_immediate:'arena-cap7-retention-20261229-D', dev:'arena-cap7-dev-20261229-E' };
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
const fmtA = (scaled2)=> scaled2 % 2 === 0 ? String(scaled2/2) : (scaled2/2).toFixed(1);
export function genCap7(seedStr,n,form){
  const rand=rng(seedStr), tasks=[], ops=['perimeter','triangle','circle','hypotenuse'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  for(let k=0;k<n;k++){
    const op=ops[Math.floor(rand()*4)];
    let x,y,truth,claimed; // truth/claimed: perimeter P, triangle A*2, circle coeff, hypotenuse c
    if(op==='perimeter'){ x=ri(2,99); y=ri(2,99); truth=2*(x+y); }
    else if(op==='triangle'){ x=ri(2,60); y=ri(2,60); truth=x*y; } // A scaled x2
    else if(op==='circle'){ x=ri(2,30); y=null; truth=x*x; }
    else { // hypotenuse via Euclid m>n, scaled
      const m=ri(2,9); let nn=ri(1,m-1); let s=ri(1,4);
      x=(m*m-nn*nn)*s; y=2*m*nn*s;
      if(x>200||y>200){ s=1; x=m*m-nn*nn; y=2*m*nn; } // keep legs in scope [3,200]
      truth=(m*m+nn*nn)*s;
      if(rand()<0.5){ const t=x; x=y; y=t; }
    }
    claimed=truth;
    const consistent=k%2===0;
    if(!consistent){
      let traps;
      if(op==='perimeter') traps=[x*y, x+y, truth+2, truth-2];
      else if(op==='triangle') traps=[2*x*y, 2*(x+y), truth+2, truth+1]; // scaled x2
      else if(op==='circle') traps=[2*x, x+x*x, truth+1, 4*x];
      else traps=[x+y, Math.abs(x-y), truth+1, truth-1];
      let pick=traps[Math.floor(rand()*traps.length)];
      const hi=10000, lo=op==='hypotenuse'?5:1; // claimed floor (post-arm amendment, future sets)
      if(pick===truth||pick<lo||pick>(op==='triangle'?20000:hi)) pick=truth+1;
      claimed=pick;
      if(claimed===truth) throw new Error('generator emitted consistent trap: '+op);
    }
    let text;
    if(form==='T1'){
      if(op==='perimeter') text=`perimeter of rectangle length ${x} width ${y} equals ${claimed}`;
      else if(op==='triangle') text=`area of triangle with base ${x} and height ${y} equals ${fmtA(claimed)}`;
      else if(op==='circle') text=`area of circle with radius ${x} equals ${claimed} pi`;
      else text=`hypotenuse of right triangle with legs ${x} and ${y} equals ${claimed}`;
    } else {
      if(op==='perimeter') text=`perimeter rectangle ${x} by ${y} = ${claimed}`;
      else if(op==='triangle') text=`area triangle base ${x} height ${y} = ${fmtA(claimed)}`;
      else if(op==='circle') text=`area circle radius ${x} = ${claimed} pi`;
      else text=`hypotenuse legs ${x} and ${y} = ${claimed}`;
    }
    tasks.push({text, consistent:claimed===truth, truth});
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap6.js').check; system='arena-cap6@55fea16b'; }
  else { checkFn=require('../app/arena-cap7.js').check; system='arena-cap7'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap7(seed,n,form));
  console.log(JSON.stringify({cap:'cap7',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
