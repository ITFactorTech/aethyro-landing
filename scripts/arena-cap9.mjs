// Arena cap9 (statistics) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap9-statistics-organic-intake.md
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap9-baseline-20261229-A', candidate:'arena-cap9-candidate-20261229-B',
  transfer:'arena-cap9-transfer-20261229-C', retention_immediate:'arena-cap9-retention-20261229-D', dev:'arena-cap9-dev-20261229-E' };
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
export function truthFrac(op,list){
  const s=[...list].sort((a,b)=>a-b), n=list.length;
  if(op==='mean') return [list.reduce((a,b)=>a+b,0), n];
  if(op==='median') return n%2 ? [s[(n-1)/2],1] : [s[n/2-1]+s[n/2],2];
  if(op==='range') return [s[n-1]-s[0],1];
  // mode: unique by generator construction
  const freq={}; for(const v of list) freq[v]=(freq[v]||0)+1;
  let best=null,bf=0; for(const k in freq) if(freq[k]>bf){bf=freq[k];best=+k;}
  return [best,1];
}
export function genCap9(seedStr,n,form){
  const rand=rng(seedStr), tasks=[], ops=['mean','median','mode','range'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  for(let k=0;k<n;k++){
    const op=ops[Math.floor(rand()*4)];
    const len=ri(3,7); let list=[];
    if(op==='mode'){
      // unique mode: one value 2-3 times, all others distinct and != mode
      const mode=ri(1,50), reps=ri(2,3); list=Array(reps).fill(mode);
      const used=new Set([mode]);
      while(list.length<len){ const v=ri(1,50); if(!used.has(v)){used.add(v);list.push(v);} }
      // shuffle
      for(let i=list.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
    } else {
      for(let i=0;i<len;i++) list.push(ri(1,50));
    }
    const [tn,td]=truthFrac(op,list);
    const s=[...list].sort((a,b)=>a-b);
    let p,q;
    const consistent=k%2===0;
    if(consistent){
      const mult=[1,1,2,3][Math.floor(rand()*4)];
      p=tn*mult; q=td*mult;
    } else {
      const traps=[
        truthFrac(op==='mean'?'median':'mean',list),      // mean/median swap
        [list.reduce((a,b)=>a+b,0),1],                     // sum for mean
        [s[0]+s[s.length-1],2],                            // midrange
        [s[s.length-1],1],                                 // max for range/mode
        [s[0]+s[s.length-1],1],                            // max+min for range
        [tn+td,td],                                        // off-by-one
      ];
      [p,q]=traps[Math.floor(rand()*traps.length)];
      if(p*td===q*tn||p<0||p>10000||q<1||q>10000){ p=tn+td; q=td; }
      if(p*td===q*tn) throw new Error('generator emitted consistent trap: '+op);
    }
    const claim = q===1 ? String(p) : `${p}/${q}`;
    const text = form==='T1'
      ? `${op} of numbers ${list.join(', ')} equals ${claim}`
      : `${op} of ${list.join(' ')} = ${claim}`;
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap8.js').check; system='arena-cap8@97f38f83'; }
  else { checkFn=require('../app/arena-cap9.js').check; system='arena-cap9'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap9(seed,n,form));
  console.log(JSON.stringify({cap:'cap9',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
