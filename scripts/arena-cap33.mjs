// Arena cap33 finite fields pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap33-finite-fields.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap33-baseline-20261229-B', candidate:'arena-cap33-candidate-20261229-C',
  transfer:'arena-cap33-transfer-20261229-T', retention_immediate:'arena-cap33-retention-20261229-R' };
const PRIMES = [5,7,11,13,17,19,23,29,31];
const mod = (a,p)=>((a%p)+p)%p;
function inv(a,p){ for(let x=1;x<p;x++) if((a*x)%p===1) return x; throw new Error('no inv'); }
function powmod(a,k,p){ let r=1%p; for(let i=0;i<k;i++) r=(r*a)%p; return r; }
function order(a,p){ let r=1; for(let d=1;d<=p;d++){ r=(r*a)%p; if(r===1) return d; } throw new Error('no order'); }
function clmul(x,y){ let r=0; while(y){ if(y&1) r^=x; x<<=1; y>>=1; } return r; }
function gf2mul(x,y,poly,n){ let r=clmul(x,y);
  for(let d=2*n-2; d>=n; d--) if(r>>d&1) r^=poly<<(d-n);
  return r; }
const bin=v=>v.toString(2);

export function genCap33(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['add','mul','inverse','power','order','gf2mul'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  const trap=(truth,cands)=>{ const w=cands.filter(v=>Number.isInteger(v)&&v>=0&&v<=999&&v!==truth);
    if(!w.length) throw new Error('no trap'); return pick(w); };
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    let text,truth,claim;
    if(kind==='gf2mul'){
      const n=pick([3,4]), poly=n===3?0b1011:0b10011, wrongPoly=n===3?0b1101:0b11001;
      const x=ri(0,(1<<n)-1), y=ri(0,(1<<n)-1);
      const tv=gf2mul(x,y,poly,n); truth=bin(tv);
      let cv=tv;
      if(!consistent) cv=trap(tv,[clmul(x,y),x*y,x^y,gf2mul(x,y,wrongPoly,n),tv+1,tv-1]);
      claim=bin(cv);
      text=form==='T1'
        ? `multiplying ${bin(x)} by ${bin(y)} in GF(2^${n}) modulo polynomial ${bin(poly)} gives ${claim}`
        : `in GF(2^${n}) with polynomial ${bin(poly)}, ${bin(x)} * ${bin(y)} = ${claim}`;
    } else {
      const p=pick(PRIMES);
      if(kind==='add'||kind==='mul'){
        const a=ri(0,p-1), b=ri(0,p-1);
        const tv=kind==='add'?mod(a+b,p):mod(a*b,p); truth=String(tv);
        let cv=tv;
        if(!consistent) cv=trap(tv, kind==='add'
          ? [a+b, mod(a+b,p-1), mod(a-b,p), tv+1, tv-1]
          : [a*b, mod(a*b,p-1), mod(a+b,p), tv+1, tv-1]);
        claim=String(cv);
        const op=kind==='add'?'+':'*', word=kind==='add'?'plus':'times';
        text=form==='T1'
          ? `in the finite field with ${p} elements, ${a} ${word} ${b} equals ${claim}`
          : `in GF(${p}), ${a} ${op} ${b} = ${claim}`;
      } else if(kind==='inverse'){
        const a=ri(1,p-1), tv=inv(a,p); truth=String(tv);
        let cv=tv;
        if(!consistent) cv=trap(tv,[p-a,a,1,tv+1,tv-1]);
        claim=String(cv);
        text=form==='T1'
          ? `in GF(${p}), the multiplicative inverse of ${a} is ${claim}`
          : `the inverse of ${a} in GF(${p}) equals ${claim}`;
      } else if(kind==='power'){
        const a=ri(0,p-1), k=ri(0,12), tv=powmod(a,k,p); truth=String(tv);
        let cv=tv;
        if(!consistent) cv=trap(tv,[Math.min(a**k,999),mod(a*k,p),
          k>0?powmod(a,k-1,p):-1,powmod(a,k+1,p),tv+1,tv-1]);
        claim=String(cv);
        text=form==='T1'
          ? `${a} raised to the power ${k} in GF(${p}) equals ${claim}`
          : `in GF(${p}), ${a}^${k} = ${claim}`;
      } else {
        const a=ri(1,p-1), tv=order(a,p); truth=String(tv);
        let cv=tv;
        if(!consistent) cv=trap(tv,[p-1,p,tv+1,tv-1]);
        claim=String(cv);
        text=form==='T1'
          ? `in GF(${p}), ${a} has multiplicative order ${claim}`
          : `the multiplicative order of ${a} in GF(${p}) equals ${claim}`;
      }
    }
    tasks.push({text,consistent:String(claim)===String(truth),truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn,system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap32.js').check; system='arena-cap32@d507d8fa'; }
  else { checkFn=require('../app/arena-cap33.js').check; system='arena-cap33'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap33(seed,n,form));
  console.log(JSON.stringify({cap:'cap33',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
