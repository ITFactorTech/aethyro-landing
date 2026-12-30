// Arena cap41 optimization pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap41-optimization.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap41-baseline-20261229-B', candidate:'arena-cap41-candidate-20261229-C',
  transfer:'arena-cap41-transfer-20261229-T', retention_immediate:'arena-cap41-retention-20261229-R' };
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
export const rat=(n,d=1)=>{ if(d<0){n=-n;d=-d;} const g=gcd(n,d)||1; return [n/g,d/g]; };
const add=(x,y)=>rat(x[0]*y[1]+y[0]*x[1],x[1]*y[1]);
const sub=(x,y)=>rat(x[0]*y[1]-y[0]*x[1],x[1]*y[1]);
const mul=(x,y)=>rat(x[0]*y[0],x[1]*y[1]);
const eq=(x,y)=>x[0]===y[0]&&x[1]===y[1];
export const fmtRat=x=>x[1]===1?String(x[0]):`${x[0]}/${x[1]}`;

export function genCap41(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['vertex','extremum','gradient','lpvalue','lpendpoint','knapsack','constrained'];
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  const intIn=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const trapRat=(truth,cands)=>{ const w=cands.filter(v=>v&&!eq(v,truth));
    if(!w.length) throw new Error('no trap'); return pick(w); };
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    let body,claimTxt,consistentClaim;
    if(kind==='vertex'||kind==='extremum'||kind==='gradient'){
      let A; do{ A=intIn(-9,9); }while(A===0||(kind==='gradient'&&A<0));
      const B=intIn(-9,9), C=intIn(-9,9);
      const vertex=rat(-B,2*A);
      if(kind==='vertex'){
        const truth=vertex;
        const claim=consistent?truth:trapRat(truth,
          [rat(B,2*A),rat(-B,A),rat(-B,2),rat(B),rat(A),add(truth,rat(1)),sub(truth,rat(1))]);
        body=`optimization vertex x-coordinate for quadratic a=${A}, b=${B}, c=${C}`;
        claimTxt=fmtRat(claim); consistentClaim=eq(claim,truth);
      } else if(kind==='extremum'){
        const truth=sub(rat(C),rat(B*B,4*A));
        const claim=consistent?truth:trapRat(truth,
          [rat(C),vertex,rat(A+B+C),rat(-truth[0],truth[1]),add(truth,rat(1)),sub(truth,rat(1))]);
        body=`optimization extremum value for quadratic a=${A}, b=${B}, c=${C}`;
        claimTxt=fmtRat(claim); consistentClaim=eq(claim,truth);
      } else {
        const X=intIn(-9,9);
        let sn,sd; do{ sn=intIn(1,9); sd=intIn(1,9); }while(gcd(sn,sd)!==1);
        const S=rat(sn,sd), grad=2*A*X+B;
        const truth=sub(rat(X),mul(S,rat(grad)));
        const claim=consistent?truth:trapRat(truth,
          [add(rat(X),mul(S,rat(grad))),rat(X-grad),sub(rat(X),mul(S,rat(A*X+B))),
           vertex,rat(X),add(truth,rat(1)),sub(truth,rat(1))]);
        body=`optimization gradient descent next x for quadratic a=${A}, b=${B}, c=${C}, start x0=${X}, step size s=${fmtRat(S)}`;
        claimTxt=fmtRat(claim); consistentClaim=eq(claim,truth);
      }
    } else if(kind==='lpvalue'||kind==='lpendpoint'){
      const P=intIn(1,9), Q=intIn(1,9), S=intIn(1,20);
      const lp=`maximize ${P} x + ${Q} y subject to x + y <= ${S}, x >= 0, y >= 0`;
      if(kind==='lpvalue'){
        const truth=rat(S*Math.max(P,Q));
        const claim=consistent?truth:trapRat(truth,
          [S*Math.min(P,Q),S*(P+Q),P+Q,S*P,S*Q,S*Math.max(P,Q)+1,S*Math.max(P,Q)-1].map(v=>rat(v)));
        body=`optimization linear program maximum value for ${lp}`;
        claimTxt=fmtRat(claim); consistentClaim=eq(claim,truth);
      } else {
        const truth=P>Q?'x':Q>P?'y':'both';
        const claim=consistent?truth:pick(['x','y','both'].filter(x=>x!==truth));
        body=`optimization linear program endpoint maximizer for ${lp}`;
        claimTxt=claim; consistentClaim=claim===truth;
      }
    } else if(kind==='knapsack'){
      const items=[0,1,2].map(()=>[intIn(1,20),intIn(1,20)]);
      const K=intIn(1,30);
      const frac=(order)=>{ let cap=K,total=rat(0);
        for(const [v,w] of order){ if(cap<=0)break;
          const take=Math.min(w,cap); total=add(total,rat(v*take,w)); cap-=take; }
        return total; };
      const byRatio=[...items].sort((x,y)=>y[0]*x[1]-x[0]*y[1]);
      const truth=frac(byRatio);
      let intOpt=0;
      for(let mask=0;mask<8;mask++){ let w=0,v=0;
        items.forEach(([iv,iw],i)=>{ if(mask>>i&1){w+=iw;v+=iv;} });
        if(w<=K&&v>intOpt)intOpt=v; }
      const claim=consistent?truth:trapRat(truth,
        [rat(intOpt),frac([...items].sort((x,y)=>y[0]-x[0])),
         frac([...items].sort((x,y)=>x[1]-y[1])),
         rat(items.reduce((s,[v])=>s+v,0)),
         rat(Math.max(...items.map(([v])=>v))),
         add(truth,rat(1)),sub(truth,rat(1))]);
      const itxt=items.map(([v,w])=>`(${v}, ${w})`).join(', ');
      body=`optimization fractional knapsack maximum value for items [${itxt}] and capacity ${K}`;
      claimTxt=fmtRat(claim); consistentClaim=eq(claim,truth);
    } else {
      const S=intIn(-20,20);
      const truth=rat(S*S,2);
      const claim=consistent?truth:trapRat(truth,
        [rat(S*S),rat(S*S,4),rat(S),rat(0),add(truth,rat(1)),sub(truth,rat(1))]);
      body=`optimization minimum value of x^2 + y^2 subject to x + y = ${S}`;
      claimTxt=fmtRat(claim); consistentClaim=eq(claim,truth);
    }
    const text=form==='T1'?`the ${body} equals ${claimTxt}`:`${body} = ${claimTxt}`;
    tasks.push({text,consistent:consistentClaim,truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn,system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap40.js').check; system='arena-cap40@d66b29a2'; }
  else { checkFn=require('../app/arena-cap41.js').check; system='arena-cap41'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap41(seed,n,form));
  console.log(JSON.stringify({cap:'cap41',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
