// Arena cap39 Markov chains pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap39-markov-chains.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap39-baseline-20261229-B', candidate:'arena-cap39-candidate-20261229-C',
  transfer:'arena-cap39-transfer-20261229-T', retention_immediate:'arena-cap39-retention-20261229-R' };
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
export const rat=(n,d=1)=>{ if(d<0){n=-n;d=-d;} const g=gcd(n,d)||1; return [n/g,d/g]; };
const add=(x,y)=>rat(x[0]*y[1]+y[0]*x[1],x[1]*y[1]);
const sub=(x,y)=>rat(x[0]*y[1]-y[0]*x[1],x[1]*y[1]);
const mul=(x,y)=>rat(x[0]*y[0],x[1]*y[1]);
const div=(x,y)=>rat(x[0]*y[1],x[1]*y[0]);
const eq=(x,y)=>x[0]===y[0]&&x[1]===y[1];
export const fmtRat=x=>x[1]===1?String(x[0]):`${x[0]}/${x[1]}`;
const matMul=(X,Y)=>[0,1].map(i=>[0,1].map(j=>
  add(mul(X[i][0],Y[0][j]),mul(X[i][1],Y[1][j]))));

export function genCap39(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['onestep','twostep','threestep','stationary','recurrence','hitting','path'];
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  const offs=[]; for(let b=2;b<=6;b++)for(let a=1;a<b;a++)if(gcd(a,b)===1)offs.push(rat(a,b));
  const trap=(truth,cands)=>{ const w=cands.filter(v=>v&&!eq(v,truth));
    if(!w.length) throw new Error('no trap'); return pick(w); };
  const idx=s=>s==='A'?0:1;
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    const p=pick(offs), q=pick(offs);
    const M=[[sub(rat(1),p),p],[q,sub(rat(1),q)]];
    const M2=matMul(M,M), M3=matMul(M2,M);
    const pi=[div(q,add(p,q)),div(p,add(p,q))];
    const mtxt=`[[${fmtRat(M[0][0])}, ${fmtRat(M[0][1])}], [${fmtRat(M[1][0])}, ${fmtRat(M[1][1])}]]`;
    let body,truth,claim;
    if(kind==='onestep'||kind==='twostep'||kind==='threestep'){
      const X=pick(['A','B']), Y=pick(['A','B']), i=idx(X), j=idx(Y);
      const steps=kind==='onestep'?1:kind==='twostep'?2:3;
      const P=steps===1?M:steps===2?M2:M3;
      truth=P[i][j];
      const e=M[i][j];
      const cands=kind==='onestep'
        ? [M[j][i],M[i][1-j],sub(rat(1),truth),pi[j],mul(e,e)]
        : kind==='twostep'
        ? [e,mul(e,e),pi[j],M2[j][i],sub(rat(1),truth)]
        : [M2[i][j],e,pi[j],mul(e,e),sub(rat(1),truth)];
      claim=consistent?truth:trap(truth,cands);
      const label=steps===1?'one-step':steps===2?'two-step':'three-step';
      body=`markov ${label} transition probability from ${X} to ${Y} for transition matrix ${mtxt}`;
    } else if(kind==='stationary'||kind==='recurrence'){
      const X=pick(['A','B']), i=idx(X);
      if(kind==='stationary'){
        truth=pi[i];
        claim=consistent?truth:trap(truth,[pi[1-i],p,q,rat(1,2),mul(truth,truth)]);
        body=`markov stationary probability of ${X} for transition matrix ${mtxt}`;
      } else {
        truth=div(rat(1),pi[i]);
        const hit=i===0?div(rat(1),p):div(rat(1),q);
        claim=consistent?truth:trap(truth,[pi[i],div(rat(1),pi[1-i]),hit,rat(1)]);
        body=`markov mean recurrence time of ${X} for transition matrix ${mtxt}`;
      }
    } else if(kind==='hitting'){
      const X=pick(['A','B']), Y=X==='A'?'B':'A', i=idx(X), j=idx(Y);
      const off=i===0?p:q, other=i===0?q:p;
      truth=div(rat(1),off);
      claim=consistent?truth:trap(truth,[div(rat(1),other),off,pi[j],rat(1)]);
      body=`markov expected hitting time from ${X} to ${Y} for transition matrix ${mtxt}`;
    } else {
      const path=[0,0,0,0].map(()=>pick(['A','B']));
      const ix=path.map(idx);
      const trans=k=>M[ix[k]][ix[k+1]];
      truth=mul(mul(trans(0),trans(1)),trans(2));
      const rev=mul(mul(M[ix[3]][ix[2]],M[ix[2]][ix[1]]),M[ix[1]][ix[0]]);
      claim=consistent?truth:trap(truth,[rev,trans(0),trans(2),M2[ix[0]][ix[3]]]);
      body=`markov path probability for path ${path.join(' ')} for transition matrix ${mtxt}`;
    }
    const text=form==='T1'?`the ${body} equals ${fmtRat(claim)}`:`${body} = ${fmtRat(claim)}`;
    tasks.push({text,consistent:eq(claim,truth),truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn,system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap38.js').check; system='arena-cap38@921f7f6f'; }
  else { checkFn=require('../app/arena-cap39.js').check; system='arena-cap39'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap39(seed,n,form));
  console.log(JSON.stringify({cap:'cap39',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
