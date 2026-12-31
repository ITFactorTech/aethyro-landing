// Arena cap2 (fractions) + cap3 (exponentiation) pilot harness, local draft.
// Preregs: prereg-2026-12-29-arena-cap2-fractions.md / -cap3-exponentiation.md
// Seed strings committed by sha256 in preregs before candidate code.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');

export const SEEDS = {
  cap2: { baseline:'arena-cap2-baseline-20261229-A', candidate:'arena-cap2-candidate-20261229-B',
    transfer:'arena-cap2-transfer-20261229-C', retention_immediate:'arena-cap2-retention-20261229-D', dev:'arena-cap2-dev-20261229-E' },
  cap3: { baseline:'arena-cap3-baseline-20261229-A', candidate:'arena-cap3-candidate-20261229-B',
    transfer:'arena-cap3-transfer-20261229-C', retention_immediate:'arena-cap3-retention-20261229-D', dev:'arena-cap3-dev-20261229-E' },
};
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
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a)||1;

export function genCap2(seedStr,n,form){
  const rand=rng(seedStr), tasks=[], ops=['+','-','*','/'];
  const words={'+':'plus','-':'minus','*':'times','/':'divided by'};
  for(let k=0;k<n;k++){
    const consistent=k%2===0, op=ops[Math.floor(rand()*4)];
    const a=1+Math.floor(rand()*12), b=2+Math.floor(rand()*11);
    const c=1+Math.floor(rand()*12), d=2+Math.floor(rand()*11);
    let tn,td; // truth numerator/denominator (td>0)
    if(op==='+'){tn=a*d+c*b;td=b*d;} else if(op==='-'){tn=a*d-c*b;td=b*d;}
    else if(op==='*'){tn=a*c;td=b*d;} else {tn=a*d;td=b*c;}
    let en,ed;
    if(consistent){ const g=gcd(tn,td); en=tn/g; ed=td/g;
      if(rand()<0.3){ const m=2+Math.floor(rand()*3); en*=m; ed*=m; } // unreduced equivalent
      if(en<0){ /* claimed e>=0 scope: use equivalent? negative truth -> flip via +? keep: regenerate as abs is wrong; instead shift op handled below */ }
    } else {
      const trap=Math.floor(rand()*3);
      if(trap===0 && (op==='+'||op==='-')){ en=a+c; ed=b+d; }        // mediant trap
      else if(trap===1){ en=a+c; ed=b*d; }                            // straight-add numerator
      else { const g=gcd(tn,td); en=tn/g+1; ed=td/g; }               // offset numerator
      if(en*td===tn*ed) en+=1;                                        // verify unequal
      if(en<0) en=Math.abs(en)+1;
    }
    // Negative truth (subtraction) cannot be claimed with e>=0 consistently:
    // generator converts such consistent tasks to inconsistent abs claim is
    // still unequal, but label must match: mark consistent=false effectively
    // by flipping claim sign representation is out of scope, so instead swap
    // operands for '-' when a/b<c/d to keep truth >=0.
    tasks.push({a,b,c,d,op,en,ed,consistent,tn,td,form});
  }
  // Fix negative-truth consistent tasks deterministically: swap fractions.
  for(const t of tasks){
    if(t.op==='-' && t.tn<0){
      [t.a,t.c]=[t.c,t.a]; [t.b,t.d]=[t.d,t.b]; t.tn=-t.tn;
      if(t.consistent){ const g=gcd(t.tn,t.td); t.en=t.tn/g; t.ed=t.td/g; }
      else if(t.en*t.td===t.tn*t.ed) t.en+=1;
    }
    t.text = t.form==='T1'
      ? `${t.a}/${t.b} ${words[t.op]} ${t.c}/${t.d} equals ${t.en}/${t.ed}`
      : `${t.a}/${t.b} ${t.op} ${t.c}/${t.d} = ${t.en}/${t.ed}`;
    // Ground-truth label recomputed, never trusted from construction:
    t.consistent = (t.en*t.td === t.tn*t.ed);
  }
  return tasks;
}
export function genCap3(seedStr,n,form){
  const rand=rng(seedStr), tasks=[];
  for(let k=0;k<n;k++){
    let a,b,truth;
    do{ a=2+Math.floor(rand()*11); b=2+Math.floor(rand()*7); truth=a**b; }while(truth>10000000);
    const consistent=k%2===0; let claimed;
    if(consistent) claimed=truth;
    else { const traps=[a*b,a+b,a**(b-1),truth+10,truth-a]; claimed=traps[Math.floor(rand()*traps.length)];
      if(claimed===truth||claimed<0) claimed=truth+1; }
    let text;
    if(form==='T1'){ const r=rand();
      if(r<0.5) text=`${a} to the power of ${b} = ${claimed}`;
      else if(b===2) text=`${a} squared = ${claimed}`;
      else if(b===3) text=`${a} cubed = ${claimed}`;
      else text=`${a} to the power of ${b} = ${claimed}`;
    } else text=`${a}^${b} = ${claimed}`;
    tasks.push({text,consistent:claimed===truth,truth});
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
  const [cap,arm]=[process.argv[2],process.argv[3]||'baseline'];
  const gen=cap==='cap2'?genCap2:genCap3;
  // baseline system: cap2 arm -> cap1; cap3 arm -> cap2 if present else cap1
  let checkFn, system;
  if(arm==='baseline'&&cap==='cap2'){ checkFn=require('../app/arena-cap1.js').check; system='arena-cap1@c3d023e'; }
  else if(arm==='baseline'){ try{ checkFn=require('../app/arena-cap2.js').check; system='arena-cap2'; }
    catch{ checkFn=require('../app/arena-cap1.js').check; system='arena-cap1@c3d023e'; } }
  else { checkFn=require(`../app/arena-${cap}.js`).check; system=`arena-${cap}`; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[cap][arm];
  const res=score(checkFn,gen(seed,n,form));
  console.log(JSON.stringify({cap,arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
