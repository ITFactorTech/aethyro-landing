// Arena cap38 Bayesian inference pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap38-bayesian-inference.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
// Iteration-2 seeds (Amendment 1: generator odds denominator >=2;
// iteration-1 sets burned, candidate unchanged).
export const SEEDS = { baseline:'arena-cap38-baseline-20261229-B', candidate:'arena-cap38-candidate2-20261229-C2',
  transfer:'arena-cap38-transfer2-20261229-T2', retention_immediate:'arena-cap38-retention2-20261229-R2' };
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
export const rat=(n,d=1)=>{ if(d<0){n=-n;d=-d;} const g=gcd(n,d)||1; return [n/g,d/g]; };
const add=(x,y)=>rat(x[0]*y[1]+y[0]*x[1],x[1]*y[1]);
const sub=(x,y)=>rat(x[0]*y[1]-y[0]*x[1],x[1]*y[1]);
const mul=(x,y)=>rat(x[0]*y[0],x[1]*y[1]);
const div=(x,y)=>rat(x[0]*y[1],x[1]*y[0]);
const eq=(x,y)=>x[0]===y[0]&&x[1]===y[1];
export const fmtRat=x=>x[1]===1?String(x[0]):`${x[0]}/${x[1]}`;
const oddsOf=p=>div(p,sub(rat(1),p));
const probOf=o=>div(o,add(rat(1),o));

export function genCap38(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['posterior','evidence','postodds','postfromodds','sequential','betamean','negposterior'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  const probs=[]; for(let b=2;b<=10;b++)for(let a=1;a<b;a++)if(gcd(a,b)===1)probs.push(rat(a,b));
  const factors=[]; for(let a=2;a<=10;a++)factors.push(rat(a));
  for(let b=2;b<=10;b++)for(let a=1;a<=10;a++)if(a!==b&&gcd(a,b)===1)factors.push(rat(a,b));
  const odds=[]; for(let b=2;b<=10;b++)for(let a=1;a<=10;a++)if(a!==b&&gcd(a,b)===1)odds.push(rat(a,b));
  const trap=(truth,cands)=>{ const w=cands.filter(v=>v&&!eq(v,truth));
    if(!w.length) throw new Error('no trap'); return pick(w); };
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    let body,truth,claim;
    if(kind==='posterior'||kind==='evidence'){
      const P=pick(probs), L=pick(probs), F=pick(probs);
      const num=mul(P,L), alt=mul(sub(rat(1),P),F), ev=add(num,alt);
      if(kind==='posterior'){
        truth=div(num,ev);
        claim=consistent?truth:trap(truth,[P,L,num,sub(rat(1),truth)]);
        body=`bayesian posterior P(H|E) for prior ${fmtRat(P)}, likelihood ${fmtRat(L)}, false positive rate ${fmtRat(F)}`;
      } else {
        truth=ev;
        claim=consistent?truth:trap(truth,[num,alt,L,div(add(L,F),rat(2))]);
        body=`bayesian evidence P(E) for prior ${fmtRat(P)}, likelihood ${fmtRat(L)}, false positive rate ${fmtRat(F)}`;
      }
    } else if(kind==='postodds'){
      const P=pick(probs), B=pick(factors), po=oddsOf(P);
      truth=mul(po,B);
      claim=consistent?truth:trap(truth,[B,po,probOf(truth),div(po,B)]);
      body=`bayesian posterior odds for prior ${fmtRat(P)} and bayes factor ${fmtRat(B)}`;
    } else if(kind==='postfromodds'){
      const O=pick(odds), B=pick(factors);
      truth=probOf(mul(O,B));
      claim=consistent?truth:trap(truth,[probOf(O),mul(O,B),probOf(div(O,B)),probOf(B)]);
      body=`bayesian posterior probability for prior odds ${fmtRat(O)} and bayes factor ${fmtRat(B)}`;
    } else if(kind==='sequential'){
      const P=pick(probs), B1=pick(factors), B2=pick(factors), po=oddsOf(P);
      truth=probOf(mul(po,mul(B1,B2)));
      claim=consistent?truth:trap(truth,[probOf(mul(po,B1)),probOf(mul(po,B2)),
        probOf(mul(po,add(B1,B2))),probOf(mul(po,div(add(B1,B2),rat(2))))]);
      body=`bayesian sequential posterior for prior ${fmtRat(P)}, bayes factor ${fmtRat(B1)}, bayes factor ${fmtRat(B2)}`;
    } else if(kind==='betamean'){
      const A=ri(1,10), B=ri(1,10); let S=ri(0,10), F=ri(0,10);
      if(S+F<2){ S=2; F=0; }
      truth=rat(A+S,A+B+S+F);
      const modeDen=A+B+S+F-2;
      claim=consistent?truth:trap(truth,[rat(S,S+F),rat(A,A+B),
        modeDen>0?rat(A+S-1,modeDen):null,rat(A+S,A+B)]);
      body=`beta posterior mean for alpha ${A}, beta ${B}, successes ${S}, failures ${F}`;
    } else {
      const P=pick(probs), Se=pick(probs), Sp=pick(probs);
      const num=mul(P,sub(rat(1),Se)), alt=mul(sub(rat(1),P),Sp);
      truth=div(num,add(num,alt));
      const posNum=mul(P,Se);
      claim=consistent?truth:trap(truth,[P,sub(rat(1),Se),num,
        div(posNum,add(posNum,mul(sub(rat(1),P),sub(rat(1),Sp))))]);
      body=`bayesian negative posterior P(H|not E) for prior ${fmtRat(P)}, sensitivity ${fmtRat(Se)}, specificity ${fmtRat(Sp)}`;
    }
    const text=form==='T1'?`the ${body} equals ${fmtRat(claim)}`:`${body} = ${fmtRat(claim)}`;
    tasks.push({text,consistent:eq(claim,truth),truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn,system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap37.js').check; system='arena-cap37@e82dc342'; }
  else { checkFn=require('../app/arena-cap38.js').check; system='arena-cap38'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap38(seed,n,form));
  console.log(JSON.stringify({cap:'cap38',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
