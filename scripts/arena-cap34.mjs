// Arena cap34 cryptography arithmetic pilot harness, local draft.
// Toy parameters only; no secrets. Prereg:
// prereg-2026-12-29-arena-cap34-cryptography-arithmetic.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap34-baseline-20261229-B', candidate:'arena-cap34-candidate-20261229-C',
  transfer:'arena-cap34-transfer-20261229-T', retention_immediate:'arena-cap34-retention-20261229-R' };
const RSA_PRIMES = [11,13,17,19,23,29,31,37,41,43,47,53];
const DH_PRIMES = [23,29,31,37,41,43,47,53];
const ES = [3,5,7,11,13,17];
const gcd=(a,b)=>b?gcd(b,a%b):a;
function inv(a,m){ for(let x=1;x<m;x++) if((a*x)%m===1) return x; return null; }
function powmod(a,k,m){ let r=1%m, b=((a%m)+m)%m; while(k>0){ if(k&1) r=(r*b)%m; b=(b*b)%m; k>>=1; } return r; }

export function genCap34(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['modulus','totient','private','encrypt','decrypt','dh_public','dh_shared'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  const trap=(truth,cands)=>{ const w=[...new Set(cands)].filter(v=>Number.isInteger(v)&&v>=0&&v<=9999&&v!==truth);
    if(!w.length) throw new Error('no trap'); return pick(w); };
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    let text,truth,claim;
    if(kind==='dh_public'||kind==='dh_shared'){
      const p=pick(DH_PRIMES), a=ri(2,p-2);
      if(kind==='dh_public'){
        const g=ri(2,p-2), tv=powmod(g,a,p); truth=tv;
        claim=consistent?tv:trap(tv,[Math.min(g**a,9999),(g*a)%p,powmod(g,a-1,p),powmod(g,a+1,p),tv+1,tv-1]);
        text=form==='T1'
          ? `in Diffie-Hellman with prime ${p} and generator ${g}, private value ${a} gives public value ${claim}`
          : `Diffie-Hellman with p = ${p}, g = ${g}, a = ${a}, public value A = ${claim}`;
      } else {
        const B=ri(1,p-1), tv=powmod(B,a,p); truth=tv;
        claim=consistent?tv:trap(tv,[(B*a)%p,powmod(B,a-1,p),powmod(B,a+1,p),(B+a)%p,tv+1,tv-1]);
        text=form==='T1'
          ? `in Diffie-Hellman with prime ${p}, peer public value ${B} and private value ${a} give shared secret ${claim}`
          : `Diffie-Hellman with p = ${p}, B = ${B}, a = ${a}, shared secret s = ${claim}`;
      }
    } else {
      let p=pick(RSA_PRIMES), q=pick(RSA_PRIMES);
      while(q===p) q=pick(RSA_PRIMES);
      const n=p*q, phi=(p-1)*(q-1);
      const validE=ES.filter(e=>gcd(e,phi)===1);
      const e=pick(validE), d=inv(e,phi);
      if(kind==='modulus'){
        truth=n;
        claim=consistent?n:trap(n,[p+q,n-1,n+1,phi,n+2]);
        text=form==='T1'
          ? `in RSA where the primes are ${p} and ${q}, the modulus equals ${claim}`
          : `RSA with p = ${p}, q = ${q}, modulus n = ${claim}`;
      } else if(kind==='totient'){
        truth=phi;
        claim=consistent?phi:trap(phi,[n-1,n-p-q,p*(q-1),q*(p-1),phi+1,phi-1]);
        text=form==='T1'
          ? `in RSA where the primes are ${p} and ${q}, Euler's totient of the modulus equals ${claim}`
          : `RSA with p = ${p}, q = ${q}, phi(n) = ${claim}`;
      } else if(kind==='private'){
        truth=d;
        claim=consistent?d:trap(d,[inv(e,n),phi-e,e,d+1,d-1]);
        text=form==='T1'
          ? `in RSA where the primes are ${p} and ${q} with public exponent ${e}, the private exponent equals ${claim}`
          : `RSA with p = ${p}, q = ${q}, e = ${e}, private exponent d = ${claim}`;
      } else if(kind==='encrypt'){
        const m=ri(0,n-1), tv=powmod(m,e,n); truth=tv;
        claim=consistent?tv:trap(tv,[Math.min(m**e,9999),(m*e)%n,powmod(m,e-1,n),powmod(m,e+1,n),powmod(m,e,p),tv+1,tv-1]);
        text=form==='T1'
          ? `encrypting message ${m} under RSA primes ${p} and ${q} with public exponent ${e} gives ciphertext ${claim}`
          : `RSA encrypt m = ${m} with p = ${p}, q = ${q}, e = ${e} gives c = ${claim}`;
      } else {
        const c=ri(0,n-1), tv=powmod(c,d,n); truth=tv;
        claim=consistent?tv:trap(tv,[(c*d)%n,powmod(c,d-1,n),powmod(c,d+1,n),powmod(c,d,p),tv+1,tv-1]);
        text=form==='T1'
          ? `decrypting ciphertext ${c} under RSA primes ${p} and ${q} with private exponent ${d} gives message ${claim}`
          : `RSA decrypt c = ${c} with p = ${p}, q = ${q}, d = ${d} gives m = ${claim}`;
      }
    }
    tasks.push({text,consistent:claim===truth,truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn,system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap33.js').check; system='arena-cap33@8898c6ff'; }
  else { checkFn=require('../app/arena-cap34.js').check; system='arena-cap34'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap34(seed,n,form));
  console.log(JSON.stringify({cap:'cap34',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
