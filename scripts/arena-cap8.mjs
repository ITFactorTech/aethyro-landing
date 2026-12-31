// Arena cap8 (probability) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap8-probability.md
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap8-baseline-20261229-A', candidate:'arena-cap8-candidate-20261229-B',
  transfer:'arena-cap8-transfer-20261229-C', retention_immediate:'arena-cap8-retention-20261229-D', dev:'arena-cap8-dev-20261229-E' };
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
export function truthFrac(op,R,B){
  const T=R+B;
  if(op==='single') return [R,T];
  if(op==='complement') return [B,T];
  if(op==='with') return [R*R,T*T];
  return [R*(R-1),T*(T-1)]; // without
}
export function genCap8(seedStr,n,form){
  const rand=rng(seedStr), tasks=[], ops=['single','complement','with','without'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  for(let k=0;k<n;k++){
    const op=ops[Math.floor(rand()*4)];
    const R=ri(2,20), B=ri(1,20), T=R+B;
    const [tn,td]=truthFrac(op,R,B);
    let p,q;
    const consistent=k%2===0;
    if(consistent){
      const mult=[1,1,2,3][Math.floor(rand()*4)]; // sometimes unreduced: equivalence in scope
      p=tn*mult; q=td*mult;
    } else {
      const traps=[
        truthFrac(op==='complement'?'single':'complement',R,B), // complement swap
        [R,B],                                                   // odds for probability
        truthFrac(op==='with'?'without':op==='without'?'with':'with',R,B), // with/without confusion
        [tn+1,td],                                               // numerator off-by-one
      ];
      [p,q]=traps[Math.floor(rand()*traps.length)];
      // Every trap verified inconsistent AND inside claimed bounds (prereg).
      if(p*td===q*tn||p<0||p>10000||q<1||q>10000){ p=tn+1; q=td; }
      if(p*td===q*tn) throw new Error('generator emitted consistent trap: '+op);
    }
    let text;
    if(form==='T1'){
      const bag=`from bag with ${R} red and ${B} blue equals ${p}/${q}`;
      if(op==='single') text=`probability of red ${bag}`;
      else if(op==='complement') text=`probability of not red ${bag}`;
      else if(op==='with') text=`probability of red then red with replacement ${bag}`;
      else text=`probability of red then red without replacement ${bag}`;
    } else {
      const bag=`bag ${R} red ${B} blue = ${p}/${q}`;
      if(op==='single') text=`probability red ${bag}`;
      else if(op==='complement') text=`probability not red ${bag}`;
      else if(op==='with') text=`probability red then red with replacement ${bag}`;
      else text=`probability red then red without replacement ${bag}`;
    }
    tasks.push({text, consistent:p*td===q*tn, truth:`${tn}/${td}`});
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap7.js').check; system='arena-cap7@c9058f05'; }
  else { checkFn=require('../app/arena-cap8.js').check; system='arena-cap8'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap8(seed,n,form));
  console.log(JSON.stringify({cap:'cap8',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
