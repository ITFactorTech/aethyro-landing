// Arena cap25 differential equations pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap25-diffeq-multidecider.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
import { renderPoly } from './arena-cap22.mjs';
import { renderTerms, antiderivTerms } from './arena-cap24.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap25-baseline-20261229-B', candidate:'arena-cap25-candidate-20261229-C',
  transfer:'arena-cap25-transfer-20261229-T', retention_immediate:'arena-cap25-retention-20261229-R' };
const expArg = k => k===1?'x':k===-1?'-x':`${k}x`;
const coefY = k => k===1?'y':k===-1?'-y':`${k}y`;
export function genCap25(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['expgrowth','const','poly','secondexp','secondtrig','ivp'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const nz=(lo,hi)=>{ let v=0; while(v===0)v=ri(lo,hi); return v; };
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    let eq, truth, claim;
    if(kind==='expgrowth'){
      const k=nz(-12,12);
      eq=`dy/dx = ${coefY(k)}`;
      truth=`C e^(${expArg(k)})`;
      claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*6);
        if(trap===0) claim=`C e^(${expArg(-k)})`;                    // exponent sign
        else if(trap===1) claim=`C e^(${expArg(k+1===0?2:k+1)})`;    // k+1 exponent
        else if(trap===2) claim=`e^(${expArg(k)})`;                  // missing C
        else if(trap===3) claim=`C + e^(${expArg(k)})`;              // additive C
        else if(trap===4) claim=`C x^${Math.abs(k)}`;                // polynomial form
        else claim=`${k}C e^(${expArg(k)})`;                         // coefficient k on C
        if(claim===truth) claim=`C e^(${expArg(k+2)})`; }
    } else if(kind==='const'){
      const k=nz(-20,20);
      eq=`dy/dx = ${k}`;
      truth=k===1?'x + C':k===-1?'-x + C':`${k}x + C`;
      claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*5);
        if(trap===0) claim=truth.replace(' + C','');                 // missing +C
        else if(trap===1) claim=k===1?'-x + C':k===-1?'x + C':`${-k}x + C`; // sign
        else if(trap===2) claim=`${k+1===0?2:k+1}x + C`;             // k+1 coeff
        else if(trap===3) claim=`x^2 + C`;                           // x^2 form
        else claim=`${k} + C`;                                       // constant only
        if(claim===truth) claim=`${k+2}x + C`; }
    } else if(kind==='poly'){
      const deg=ri(1,3), c=[];
      for(let d=0;d<=deg;d++) c.push(d===deg?nz(-9,9):ri(-9,9));
      eq=`dy/dx = (${renderPoly(c)})`;
      truth=renderTerms(antiderivTerms(c,'truth'))+' + C';
      claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*5);
        if(trap===0) claim=renderTerms(antiderivTerms(c,'truth'));    // missing +C
        else if(trap===1){ const deriv=c.slice(1).map((v,i)=>v*(i+1)); // derivative
          claim=renderPoly(deriv.length?deriv:[0])+' + C'; }
        else if(trap===2) claim=renderTerms(antiderivTerms(c,'nodivide'))+' + C';
        else if(trap===3) claim=renderTerms(antiderivTerms(c,'noraise'))+' + C';
        else claim=renderTerms(antiderivTerms(c,'unreduced'))+' + C';
        if(claim===truth) claim=renderTerms(antiderivTerms(c,'truth')); }
    } else if(kind==='secondexp'){
      const a=ri(1,9);
      eq=a===1?`y'' - y = 0`:`y'' - ${a*a}y = 0`;
      truth=`C1 e^(${expArg(a)}) + C2 e^(${expArg(-a)})`;
      claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*6);
        if(trap===0) claim=`C1 e^(${expArg(a)})`;                    // single term
        else if(trap===1) claim=`C1 cos(${expArg(a)}) + C2 sin(${expArg(a)})`; // trig claim
        else if(trap===2) claim=`C1 e^(${expArg(a)}) + C2 e^(${expArg(a)})`;   // same sign
        else if(trap===3) claim=`C1 e^(${expArg(a+1)}) + C2 e^(${expArg(-(a+1))})`; // a+1
        else if(trap===4) claim=`C1 e^(${expArg(a)}) + e^(${expArg(-a)})`;     // missing C2
        else claim=`C2 e^(${expArg(-a)}) + C1 e^(${expArg(a)})`;     // swapped order
        if(claim===truth) claim=`C1 e^(${expArg(a)})`; }
    } else if(kind==='secondtrig'){
      const a=ri(1,9);
      eq=a===1?`y'' + y = 0`:`y'' + ${a*a}y = 0`;
      truth=`C1 cos(${expArg(a)}) + C2 sin(${expArg(a)})`;
      claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*6);
        if(trap===0) claim=`C1 e^(${expArg(a)}) + C2 e^(${expArg(-a)})`; // exp claim
        else if(trap===1) claim=`C1 cos(${expArg(a)})`;              // single term
        else if(trap===2) claim=`C1 cos(${expArg(a)}) - C2 sin(${expArg(a)})`; // minus
        else if(trap===3) claim=`C1 cos(${expArg(a+1)}) + C2 sin(${expArg(a+1)})`; // a+1
        else if(trap===4) claim=`C1 sin(${expArg(a)}) + C2 cos(${expArg(a)})`; // swapped
        else claim=`cos(${expArg(a)}) + sin(${expArg(a)})`;          // missing C1/C2
        if(claim===truth) claim=`C1 cos(${expArg(a)})`; }
    } else { // ivp
      const k=nz(-9,9), A=nz(-20,20);
      eq=`dy/dx = ${coefY(k)} with y(0) = ${A}`;
      truth=A===1?`e^(${expArg(k)})`:A===-1?`-e^(${expArg(k)})`:`${A}e^(${expArg(k)})`;
      claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*6);
        if(trap===0) claim=`C e^(${expArg(k)})`;                     // C retained
        else if(trap===1) claim=`${A+k===0?A+1:A+k}e^(${expArg(k)})`; // A+k coeff
        else if(trap===2) claim=A===1?`-e^(${expArg(k)})`:A===-1?`e^(${expArg(k)})`:`${-A}e^(${expArg(k)})`; // sign A
        else if(trap===3) claim=(A===1?'':A===-1?'-':A)+`e^(${expArg(-k)})`;    // exponent sign
        else if(trap===4) claim=(A===1?'':A===-1?'-':A)+`e^(${expArg(k+1===0?2:k+1)})`; // k+1
        else claim=`e^(${expArg(k)})`;                               // missing coeff
        if(claim===truth) claim=`${A+2}e^(${expArg(k)})`; }
    }
    const text=form==='T1'?`the solution of ${eq} is y equals ${claim}`
      :`solution of ${eq} is y = ${claim}`;
    const isCons=claim===truth;
    if(isCons!==consistent) throw new Error('generator consistency mismatch cap25 '+kind+' '+text+' truth '+truth);
    tasks.push({text,consistent,truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap24.js').check; system='arena-cap24@4bda30e0'; }
  else { checkFn=require('../app/arena-cap25.js').check; system='arena-cap25'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap25(seed,n,form));
  console.log(JSON.stringify({cap:'cap25',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
