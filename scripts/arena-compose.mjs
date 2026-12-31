// Arena composition (multi-capability bundle) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap17-sets-composition.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, fmtSet, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-compose-baseline-20261229-B', candidate:'arena-compose-candidate-20261229-C',
  transfer:'arena-compose-transfer-20261229-T', retention_immediate:'arena-compose-retention-20261229-R' };
const r2=x=>Math.round(x*100)/100;
function gcd(a,b){return b?gcd(b,a%b):a;}
// Each subclaim generator returns {text, consistent} with verified trap.
function subSets(rand,form,consistent){
  const draw=()=>{const s=new Set();for(let e=0;e<=9;e++)if(rand()<0.4)s.add(e);return s;};
  const A=draw(),B=draw(),truth=new Set([...A,...B]);
  let claim=truth;
  if(!consistent){ claim=new Set([...A].filter(x=>B.has(x)));
    if(claim.size===truth.size){claim=new Set(truth);claim.has(0)?claim.delete(0):claim.add(0);} }
  const text=form==='T1'?`the union of ${fmtSet(A)} and ${fmtSet(B)} equals ${fmtSet(claim)}`
                        :`${fmtSet(A)} union ${fmtSet(B)} = ${fmtSet(claim)}`;
  return {text,consistent};
}
function subFractions(rand,form,consistent){
  const a=1+Math.floor(rand()*9),b=2+Math.floor(rand()*8),c=1+Math.floor(rand()*9),d=2+Math.floor(rand()*8);
  let n=a*d+c*b, dn=b*d; const g=gcd(n,dn); n/=g; dn/=g;
  let cn=n, cd=dn;
  if(!consistent){ // mediant trap, verified wrong (fallback n+1)
    cn=a+c; cd=b+d; if(cn*dn===n*cd){cn=n+1;cd=dn;} }
  const text=form==='T1'?`${a}/${b} plus ${c}/${d} equals ${cn}/${cd}`
                        :`${a}/${b} + ${c}/${d} = ${cn}/${cd}`;
  return {text,consistent};
}
function subExponent(rand,form,consistent){
  const a=2+Math.floor(rand()*8), b=2+Math.floor(rand()*5);
  const truth=Math.pow(a,b);
  let claim=truth;
  if(!consistent){ claim=a*b; if(claim===truth)claim=truth+1; }
  const text=form==='T1'?`${a} to the power of ${b} = ${claim}`:`${a}^${b} = ${claim}`;
  return {text,consistent};
}
function subPercent(rand,form,consistent){
  const S=r2(20+rand()*480), p=1+Math.floor(rand()*60), q=1+Math.floor(rand()*60);
  const truth=r2(S*(1-p/100)*(1+q/100));
  let claim=truth;
  if(!consistent){ claim=r2(S*(1+(-p+q)/100)); if(claim===truth)claim=r2(truth+1); }
  const text=form==='T1'?`price ${S.toFixed(2)} discounted ${p}% then taxed ${q}% = ${claim.toFixed(2)}`
                        :`start ${S.toFixed(2)}, ${p}% off, then ${q}% increase = ${claim.toFixed(2)}`;
  return {text,consistent};
}
const FAMILIES=[subSets,subFractions,subExponent,subPercent];
export function genCompose(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  for(let t=0;t<nTasks;t++){
    const k=2+Math.floor(rand()*2); // 2-3 subclaims
    const idx=[0,1,2,3].sort(()=>rand()-0.5).slice(0,k);
    const consistent=t%2===0;
    const badAt=consistent?-1:Math.floor(rand()*k);
    const subs=idx.map((fi,i)=>FAMILIES[fi](rand,form,i!==badAt));
    tasks.push({text:subs.map(s=>s.text).join(' AND '), consistent,
      truth:consistent?'all consistent':'exactly one inconsistent'});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap17.js').check; system='arena-cap17@c6c5a944'; }
  else { checkFn=require('../app/arena-compose.js').check; system='arena-compose'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCompose(seed,n,form));
  console.log(JSON.stringify({cap:'compose',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
