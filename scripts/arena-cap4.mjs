// Arena cap4 (unit conversion) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap4-unit-conversion.md
// Seed strings committed by sha256 in prereg before candidate code.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap4-baseline-20261229-A', candidate:'arena-cap4-candidate-20261229-B',
  transfer:'arena-cap4-transfer-20261229-C', retention_immediate:'arena-cap4-retention-20261229-D', dev:'arena-cap4-dev-20261229-E' };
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
// [large, small, factor, largeWord, smallWord]
export const PAIRS = [
  ['km','m',1000,'kilometers','meters'], ['m','cm',100,'meters','centimeters'],
  ['cm','mm',10,'centimeters','millimeters'], ['kg','g',1000,'kilograms','grams'],
  ['g','mg',1000,'grams','milligrams'], ['L','mL',1000,'liters','milliliters'],
  ['h','min',60,'hours','minutes'], ['min','s',60,'minutes','seconds'],
];
// exact decimal formatting from scaled integer (scale 1000)
function fmt(scaled){ const neg=scaled<0; scaled=Math.abs(scaled);
  const ip=Math.floor(scaled/1000), fp=scaled%1000;
  let s=String(ip); if(fp) s+='.'+String(fp).padStart(3,'0').replace(/0+$/,'');
  return (neg?'-':'')+s; }
export function genCap4(seedStr,n,form){
  const rand=rng(seedStr), tasks=[];
  for(let k=0;k<n;k++){
    const [large,small,factor,lw,sw]=PAIRS[Math.floor(rand()*PAIRS.length)];
    const reverse=rand()<0.5;
    // source value scaled x1000: 0.001..9999.999 but keep claimed in scope
    let srcScaled;
    if(!reverse){ srcScaled=1+Math.floor(rand()*200000); } // <=200.000 large
    else { srcScaled=(1+Math.floor(rand()*200000))*factor; } // small units, claimed <=200
    // truth claimed scaled x1000, exact integer
    const truthScaled = reverse ? srcScaled/factor : srcScaled*factor;
    const consistent=k%2===0; let claimedScaled=truthScaled;
    if(!consistent){
      const traps=[truthScaled*10, Math.round(truthScaled/10), truthScaled+1000*factor,
        truthScaled===srcScaled?truthScaled+1000:srcScaled, // inverted/no-convert
        Math.round(truthScaled*(factor===60?100/60:60/factor))];
      claimedScaled=traps[Math.floor(rand()*traps.length)];
      if(claimedScaled===truthScaled||claimedScaled<0) claimedScaled=truthScaled+1000;
    }
    const srcUnit=reverse?small:large, dstUnit=reverse?large:small;
    const srcWord=reverse?sw:lw, dstWord=reverse?lw:sw;
    const text = form==='T1'
      ? `${fmt(srcScaled)} ${srcWord} equals ${fmt(claimedScaled)} ${dstWord}`
      : `${fmt(srcScaled)} ${srcUnit} = ${fmt(claimedScaled)} ${dstUnit}`;
    tasks.push({text, consistent: claimedScaled===truthScaled, truth: fmt(truthScaled)});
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
  if(arm==='baseline'){ checkFn=require('../app/arena-cap3.js').check; system='arena-cap3@b8911b1'; }
  else { checkFn=require('../app/arena-cap4.js').check; system='arena-cap4'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap4(seed,n,form));
  console.log(JSON.stringify({cap:'cap4',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
