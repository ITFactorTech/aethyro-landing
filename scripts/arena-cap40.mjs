// Arena cap40 game theory pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap40-game-theory.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap40-baseline-20261229-B', candidate:'arena-cap40-candidate-20261229-C',
  transfer:'arena-cap40-transfer-20261229-T', retention_immediate:'arena-cap40-retention-20261229-R' };
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
export const rat=(n,d=1)=>{ if(d<0){n=-n;d=-d;} const g=gcd(n,d)||1; return [n/g,d/g]; };
const add=(x,y)=>rat(x[0]*y[1]+y[0]*x[1],x[1]*y[1]);
const mul=(x,y)=>rat(x[0]*y[0],x[1]*y[1]);
const eq=(x,y)=>x[0]===y[0]&&x[1]===y[1];
export const fmtRat=x=>x[1]===1?String(x[0]):`${x[0]}/${x[1]}`;

export function genCap40(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['nash','domrow','domcol','maximin','minimax','mixed','value'];
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  const intIn=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const trapRat=(truth,cands)=>{ const w=cands.filter(v=>v&&!eq(v,truth));
    if(!w.length) throw new Error('no trap'); return pick(w); };
  const trapTok=(truth,toks)=>pick(toks.filter(t=>t!==truth));
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    let body,claimTxt,consistentClaim;
    if(kind==='nash'||kind==='domrow'||kind==='domcol'){
      // B[i][j] = [rowPayoff, colPayoff]
      const B=[0,1].map(()=>[0,1].map(()=>[intIn(-5,5),intIn(-5,5)]));
      const btxt=`[[(${B[0][0][0]}, ${B[0][0][1]}), (${B[0][1][0]}, ${B[0][1][1]})], [(${B[1][0][0]}, ${B[1][0][1]}), (${B[1][1][0]}, ${B[1][1][1]})]]`;
      const rowBR=(i,j)=>B[i][j][0]>=B[1-i][j][0];
      const colBR=(i,j)=>B[i][j][1]>=B[i][1-j][1];
      if(kind==='nash'){
        let truth=0,rowBRn=0,colBRn=0;
        const maxR=Math.max(...B.flat().map(c=>c[0])), maxC=Math.max(...B.flat().map(c=>c[1]));
        let maxRn=0,maxCn=0;
        for(let i=0;i<2;i++)for(let j=0;j<2;j++){
          if(rowBR(i,j))rowBRn++; if(colBR(i,j))colBRn++;
          if(rowBR(i,j)&&colBR(i,j))truth++;
          if(B[i][j][0]===maxR)maxRn++; if(B[i][j][1]===maxC)maxCn++;
        }
        const claim=consistent?rat(truth)
          :trapRat(rat(truth),[rowBRn,colBRn,maxRn,maxCn,4-truth,truth+1,truth-1].map(v=>rat(v)));
        body=`game Nash equilibrium count for bimatrix ${btxt}`;
        claimTxt=fmtRat(claim); consistentClaim=eq(claim,rat(truth));
      } else if(kind==='domrow'){
        const top=B[0][0][0]>B[1][0][0]&&B[0][1][0]>B[1][1][0];
        const bot=B[1][0][0]>B[0][0][0]&&B[1][1][0]>B[0][1][0];
        const truth=top?'Top':bot?'Bottom':'none';
        const claim=consistent?truth:trapTok(truth,['Top','Bottom','none']);
        body=`game strictly dominant strategy for row player in bimatrix ${btxt}`;
        claimTxt=claim; consistentClaim=claim===truth;
      } else {
        const left=B[0][0][1]>B[0][1][1]&&B[1][0][1]>B[1][1][1];
        const right=B[0][1][1]>B[0][0][1]&&B[1][1][1]>B[1][0][1];
        const truth=left?'Left':right?'Right':'none';
        const claim=consistent?truth:trapTok(truth,['Left','Right','none']);
        body=`game strictly dominant strategy for column player in bimatrix ${btxt}`;
        claimTxt=claim; consistentClaim=claim===truth;
      }
    } else {
      let a,b,c,d,maximin,minimax;
      do { a=intIn(-9,9); b=intIn(-9,9); c=intIn(-9,9); d=intIn(-9,9);
        maximin=Math.max(Math.min(a,b),Math.min(c,d));
        minimax=Math.min(Math.max(a,c),Math.max(b,d));
      } while((kind==='mixed'||kind==='value')&&!(maximin<minimax));
      const mtxt=`[[${a}, ${b}], [${c}, ${d}]]`;
      const den=a-b-c+d;
      const p=rat(d-c,den), q=rat(d-b,den);
      const value=add(mul(p,rat(a)),mul(rat(p[1]-p[0],p[1]),rat(c)));
      let truth;
      if(kind==='maximin'){
        truth=rat(maximin);
        const claim=consistent?truth:trapRat(truth,
          [minimax,Math.max(a,b,c,d),Math.min(a,b,c,d),Math.min(a,b),Math.min(c,d),
           Math.max(a,c),Math.max(b,d),maximin+1,maximin-1].map(v=>rat(v)));
        body=`zero-sum game maximin value for payoff matrix ${mtxt}`;
        claimTxt=fmtRat(claim); consistentClaim=eq(claim,truth);
      } else if(kind==='minimax'){
        truth=rat(minimax);
        const claim=consistent?truth:trapRat(truth,
          [maximin,Math.max(a,b,c,d),Math.min(a,b,c,d),Math.max(a,c),Math.max(b,d),
           Math.min(a,b),Math.min(c,d),minimax+1,minimax-1].map(v=>rat(v)));
        body=`zero-sum game minimax value for payoff matrix ${mtxt}`;
        claimTxt=fmtRat(claim); consistentClaim=eq(claim,truth);
      } else if(kind==='mixed'){
        truth=p;
        const claim=consistent?truth:trapRat(truth,
          [q,rat(p[1]-p[0],p[1]),rat(1,2),rat(maximin),rat(minimax)]);
        body=`zero-sum game optimal probability row player plays Top for payoff matrix ${mtxt}`;
        claimTxt=fmtRat(claim); consistentClaim=eq(claim,truth);
      } else {
        truth=value;
        const claim=consistent?truth:trapRat(truth,
          [rat(maximin),rat(minimax),rat(a),rat(b),rat(c),rat(d),p,rat(a+b+c+d,4)]);
        body=`zero-sum game value for payoff matrix ${mtxt}`;
        claimTxt=fmtRat(claim); consistentClaim=eq(claim,truth);
      }
    }
    const text=form==='T1'?`the ${body} equals ${claimTxt}`:`${body} = ${claimTxt}`;
    tasks.push({text,consistent:consistentClaim,truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn,system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap39.js').check; system='arena-cap39@347a6bc2'; }
  else { checkFn=require('../app/arena-cap40.js').check; system='arena-cap40'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap40(seed,n,form));
  console.log(JSON.stringify({cap:'cap40',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
