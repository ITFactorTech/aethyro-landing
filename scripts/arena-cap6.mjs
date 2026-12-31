// Arena cap6 (ratio/proportion) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap6-ratio-proportion.md
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap6-baseline-20261229-A', candidate:'arena-cap6-candidate-20261229-B',
  transfer:'arena-cap6-transfer-20261229-C', retention_immediate:'arena-cap6-retention-20261229-D', dev:'arena-cap6-dev-20261229-E' };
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
function gcd(a,b){ return b ? gcd(b, a % b) : a; }
export function genCap6(seedStr,n,form){
  const rand=rng(seedStr), tasks=[], ops=['equiv','scale','simplify','solve'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  for(let k=0;k<n;k++){
    const op=ops[Math.floor(rand()*4)];
    let a,b,c,d,kk=null,truthC,truthD;
    if(op==='equiv'){
      a=ri(2,40); b=ri(2,40); kk=ri(2,12); truthC=a*kk; truthD=b*kk; c=truthC; d=truthD;
    } else if(op==='scale'){
      a=ri(2,40); b=ri(2,40); kk=ri(2,12); truthC=a*kk; truthD=b*kk; c=truthC; d=truthD;
    } else if(op==='simplify'){
      let c0=ri(1,30), d0=ri(1,30);
      while(gcd(c0,d0)!==1){ d0=d0%30+1; }
      const g=ri(2,15); a=c0*g; b=d0*g; truthC=c0; truthD=d0; c=c0; d=d0;
    } else { // solve: a:b = c:x, truth x = d
      a=ri(2,30); b=ri(2,30); const t=ri(2,15); c=a*t; truthC=c; truthD=b*t; d=truthD;
    }
    const consistent=k%2===0;
    if(!consistent){
      let traps;
      if(op==='equiv') traps=[[a+kk,b+kk],[truthD,truthC],[truthC+1,truthD],[truthC,truthD+1]];
      else if(op==='scale') traps=[[a+kk,b+kk],[truthC,b+kk],[a+kk,truthD],[truthC+1,truthD]];
      else if(op==='simplify') traps=[[a,b],[truthC+1,truthD],[truthD,truthC],[truthC,truthD+1]];
      else traps=[[c,c*b],[c,truthD+1],[c,b+c],[c,c]];
      const isConsistent=(cc,dd)=>{
        if(op==='equiv'||op==='solve') return a*dd===b*cc;
        return cc===truthC&&dd===truthD;
      };
      let pick=traps[Math.floor(rand()*traps.length)];
      // Trap must be inconsistent AND inside scope bounds [1,1000] (prereg).
      if(isConsistent(pick[0],pick[1])||pick[0]<1||pick[0]>1000||pick[1]<1||pick[1]>1000){
        pick = op==='solve' ? [c,truthD+1] : [truthC+1,truthD];
      }
      c=pick[0]; d=pick[1];
      if(isConsistent(c,d)) throw new Error('generator emitted consistent trap: '+op);
    }
    let text;
    if(form==='T1'){
      if(op==='equiv') text=`ratio ${a} to ${b} equals ${c} to ${d}`;
      else if(op==='scale') text=`ratio ${a} to ${b} scaled by ${kk} equals ${c} to ${d}`;
      else if(op==='simplify') text=`ratio ${a} to ${b} simplified equals ${c} to ${d}`;
      else text=`proportion ${a} to ${b} equals ${c} to x, x equals ${d}`;
    } else {
      if(op==='equiv') text=`ratio ${a}:${b} = ${c}:${d}`;
      else if(op==='scale') text=`ratio ${a}:${b} scaled by ${kk} = ${c}:${d}`;
      else if(op==='simplify') text=`ratio ${a}:${b} simplified = ${c}:${d}`;
      else text=`proportion ${a}:${b} = ${c}:x, x = ${d}`;
    }
    const truthConsistent = (op==='equiv'||op==='solve') ? a*d===b*c : (c===truthC&&d===truthD);
    tasks.push({text, consistent:truthConsistent, truth:`${truthC}:${truthD}`});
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap5.js').check; system='arena-cap5@89667db6'; }
  else { checkFn=require('../app/arena-cap6.js').check; system='arena-cap6'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap6(seed,n,form));
  console.log(JSON.stringify({cap:'cap6',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
