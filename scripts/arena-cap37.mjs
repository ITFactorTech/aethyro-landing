// Arena cap37 probability distributions pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap37-probability-distributions.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap37-baseline-20261229-B', candidate:'arena-cap37-candidate-20261229-C',
  transfer:'arena-cap37-transfer-20261229-T', retention_immediate:'arena-cap37-retention-20261229-R' };
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
export const rat=(n,d=1)=>{ if(d<0){n=-n;d=-d;} const g=gcd(n,d)||1; return [n/g,d/g]; };
const add=(x,y)=>rat(x[0]*y[1]+y[0]*x[1],x[1]*y[1]);
const sub=(x,y)=>rat(x[0]*y[1]-y[0]*x[1],x[1]*y[1]);
const mul=(x,y)=>rat(x[0]*y[0],x[1]*y[1]);
const div=(x,y)=>rat(x[0]*y[1],x[1]*y[0]);
const pow=(x,e)=>rat(x[0]**e,x[1]**e);
const eq=(x,y)=>x[0]===y[0]&&x[1]===y[1];
export const fmtRat=x=>x[1]===1?String(x[0]):`${x[0]}/${x[1]}`;
export const choose=(n,k)=>{ if(k<0||k>n) return 0; k=Math.min(k,n-k);
  let r=1; for(let i=0;i<k;i++) r=r*(n-i)/(i+1); return r; };
const binomPmf=(n,k,p)=>mul(rat(choose(n,k)),mul(pow(p,k),pow(sub(rat(1),p),n-k)));

export function genCap37(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['binompmf','binomcdf','binomvar','geopmf','geomean','hyper','uniformvar'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  const probs=[]; for(let b=2;b<=6;b++)for(let a=1;a<b;a++)if(gcd(a,b)===1)probs.push(rat(a,b));
  const trap=(truth,cands)=>{ const w=cands.filter(v=>v&&!eq(v,truth));
    if(!w.length) throw new Error('no trap'); return pick(w); };
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    const p=pick(probs), q=sub(rat(1),p), pStr=fmtRat(p);
    let text,truth,claim;
    if(kind==='binompmf'){
      const n=ri(1,10), k=ri(0,n); truth=binomPmf(n,k,p);
      const kAlt=k<n?k+1:k-1;
      claim=consistent?truth:trap(truth,[mul(pow(p,k),pow(q,n-k)),
        mul(rat(choose(n,k)),mul(pow(q,k),pow(p,n-k))),binomPmf(n,kAlt,p),mul(rat(n),p)]);
      text=form==='T1'?`the binomial probability P(X=${k}) for n=${n} and p=${pStr} equals ${fmtRat(claim)}`
                      :`binomial probability P(X=${k}) for n=${n} and p=${pStr} = ${fmtRat(claim)}`;
    } else if(kind==='binomcdf'){
      const n=ri(1,8), k=ri(0,n);
      truth=rat(0); for(let i=0;i<=k;i++) truth=add(truth,binomPmf(n,i,p));
      let lt=rat(0); for(let i=0;i<k;i++) lt=add(lt,binomPmf(n,i,p));
      let ge=rat(0); for(let i=k;i<=n;i++) ge=add(ge,binomPmf(n,i,p));
      claim=consistent?truth:trap(truth,[lt,ge,binomPmf(n,k,p),sub(rat(1),truth)]);
      text=form==='T1'?`the binomial cumulative probability P(X<=${k}) for n=${n} and p=${pStr} equals ${fmtRat(claim)}`
                      :`binomial cumulative probability P(X<=${k}) for n=${n} and p=${pStr} = ${fmtRat(claim)}`;
    } else if(kind==='binomvar'){
      const n=ri(2,12); truth=mul(rat(n),mul(p,q));
      claim=consistent?truth:trap(truth,[mul(rat(n),p),mul(rat(n),pow(p,2)),mul(p,q),mul(rat(n),q)]);
      text=form==='T1'?`the binomial variance for n=${n} and p=${pStr} equals ${fmtRat(claim)}`
                      :`binomial variance for n=${n} and p=${pStr} = ${fmtRat(claim)}`;
    } else if(kind==='geopmf'){
      const k=ri(1,6); truth=mul(pow(q,k-1),p);
      claim=consistent?truth:trap(truth,[mul(pow(q,k),p),pow(q,k-1),
        mul(pow(p,k-1),q),rat(1,k)]);
      text=form==='T1'?`the geometric probability P(X=${k}) for p=${pStr} equals ${fmtRat(claim)}`
                      :`geometric probability P(X=${k}) for p=${pStr} = ${fmtRat(claim)}`;
    } else if(kind==='geomean'){
      truth=div(rat(1),p);
      claim=consistent?truth:trap(truth,[div(q,p),p,div(rat(1),q),rat(1)]);
      text=form==='T1'?`the geometric mean for p=${pStr} equals ${fmtRat(claim)}`
                      :`geometric mean for p=${pStr} = ${fmtRat(claim)}`;
    } else if(kind==='hyper'){
      const N=ri(6,12), K=ri(1,N-1), D=ri(1,Math.min(5,N-1));
      const lo=Math.max(0,D-(N-K)), hi=Math.min(D,K), k=ri(lo,hi);
      truth=rat(choose(K,k)*choose(N-K,D-k),choose(N,D));
      const kAlt=k<hi?k+1:(k>lo?k-1:null);
      claim=consistent?truth:trap(truth,[binomPmf(D,k,rat(K,N)),
        rat(choose(K,k)*choose(N-K,D-k)),
        rat(choose(N-K,k)*choose(K,D-k),choose(N,D)),
        kAlt===null?null:rat(choose(K,kAlt)*choose(N-K,D-kAlt),choose(N,D))]);
      text=form==='T1'?`the hypergeometric probability P(X=${k}) for population ${N}, successes ${K}, draws ${D} equals ${fmtRat(claim)}`
                      :`hypergeometric probability P(X=${k}) for population ${N}, successes ${K}, draws ${D} = ${fmtRat(claim)}`;
    } else {
      const A=ri(0,11), B=ri(A+1,Math.min(12,A+11)), m=B-A+1;
      truth=rat(m*m-1,12);
      claim=consistent?truth:trap(truth,[rat((B-A)**2,12),rat(A+B,2),
        rat(m*m,12),rat((m-1)**2,12)]);
      text=form==='T1'?`the discrete uniform variance for integers ${A} to ${B} equals ${fmtRat(claim)}`
                      :`discrete uniform variance for integers ${A} to ${B} = ${fmtRat(claim)}`;
    }
    tasks.push({text,consistent:eq(claim,truth),truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn,system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap36.js').check; system='arena-cap36@09106f2e'; }
  else { checkFn=require('../app/arena-cap37.js').check; system='arena-cap37'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap37(seed,n,form));
  console.log(JSON.stringify({cap:'cap37',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
