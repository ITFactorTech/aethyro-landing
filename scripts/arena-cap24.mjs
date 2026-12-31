// Arena cap24 integrals pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap24-integrals-specificity.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
import { renderPoly } from './arena-cap22.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap24-baseline-20261229-B', candidate:'arena-cap24-candidate-20261229-C',
  transfer:'arena-cap24-transfer-20261229-T', retention_immediate:'arena-cap24-retention-20261229-R' };
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
export function renderRat(p,q){ if(q<0){p=-p;q=-q;} const g=gcd(p,q)||1; p/=g;q/=g;
  return q===1?String(p):p+'/'+q; }
const evalPoly=(c,v)=>c.reduce((s,coef,d)=>s+coef*Math.pow(v,d),0);
// terms: [{deg,p,q}] signed numerator p over q>0, rendered as written
// (raw unreduced allowed for traps). Canonical truth terms are reduced.
export function renderTerms(terms){
  const ts=terms.filter(t=>t.p!==0).sort((a,b)=>b.deg-a.deg);
  if(!ts.length) return '0';
  return ts.map((t,i)=>{
    const mag=Math.abs(t.p);
    let body;
    const coef = t.q===1 ? (mag===1&&t.deg>0?'':String(mag)) : `(${mag}/${t.q})`;
    if(t.deg===0) body = t.q===1?String(mag):`(${mag}/${t.q})`;
    else if(t.deg===1) body = coef+'x';
    else body = coef+'x^'+t.deg;
    return i===0 ? (t.p<0?'-':'')+body : (t.p<0?' - ':' + ')+body;
  }).join('');
}
export function antiderivTerms(c, mode){
  // mode: truth | nodivide | noraise | unreduced
  const terms=[];
  for(let d=0;d<c.length;d++){ if(!c[d]) continue;
    let p,q,deg;
    if(mode==='nodivide'){ p=c[d]; q=1; deg=d+1; }
    else if(mode==='noraise'){ p=c[d]; q=d+1; deg=d; }
    else { p=c[d]; q=d+1; deg=d+1; }
    const g=gcd(p,q)||1; p/=g; q/=g;
    terms.push({deg,p,q});
  }
  if(mode==='unreduced'&&terms.length){
    const t=terms.find(t=>t.q>1)||terms[0];
    t.p*=2; t.q*=2;
  }
  return terms;
}
export function genCap24(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['defpoly','indefpoly','invx','exp','trigindef','deftrig'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const nz=(lo,hi)=>{ let v=0; while(v===0)v=ri(lo,hi); return v; };
  const randPoly=(minDeg,maxDeg)=>{ const deg=ri(minDeg,maxDeg), c=[];
    for(let d=0;d<=deg;d++) c.push(d===deg?nz(-9,9):ri(-9,9)); return c; };
  for(let t=0;t<nTasks;t++){
    let kind=forms[Math.floor(rand()*forms.length)];
    if(form==='T1'){ if(kind==='invx')kind='defpoly';
      else if(kind==='exp')kind='indefpoly';
      else if(kind==='trigindef')kind='deftrig'; }
    const consistent=t%2===0;
    let text, truthText, claimText;
    if(kind==='defpoly'){
      const c=randPoly(1,3); let a=ri(-9,9), b=ri(-9,9);
      if(a===b) b=a===9?8:a+1;
      // truth numerator over 12
      let num=0;
      for(let d=0;d<c.length;d++) num+=c[d]*(12/(d+1))*(Math.pow(b,d+1)-Math.pow(a,d+1));
      const truth=renderRat(num,12);
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*4);
        if(trap===0) claim=renderRat(-num,12);                       // bound-swap sign
        else if(trap===1){ const g=gcd(num,12)||1;                   // unreduced
          claim=(num/g*2)+'/'+(12/g*2); if(num===0)claim='0/2'; }
        else if(trap===2) claim=String(evalPoly(c,b)-evalPoly(c,a)); // integrand diff
        else claim=renderRat(num+12,12);                             // off by one
        if(claim===truth) claim=renderRat(num+24,12); }
      truthText=truth; claimText=claim;
      text=form==='T1'?`the integral from ${a} to ${b} of (${renderPoly(c)}) dx equals ${claim}`
        :`integral from ${a} to ${b} of (${renderPoly(c)}) dx = ${claim}`;
    } else if(kind==='indefpoly'){
      const c=randPoly(0,3);
      const truth=renderTerms(antiderivTerms(c,'truth'))+' + C';
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*5);
        if(trap===0) claim=renderTerms(antiderivTerms(c,'truth'));            // missing +C
        else if(trap===1){ const deriv=c.slice(1).map((v,i)=>v*(i+1));        // derivative
          claim=renderPoly(deriv.length?deriv:[0])+' + C'; }
        else if(trap===2) claim=renderTerms(antiderivTerms(c,'nodivide'))+' + C';
        else if(trap===3) claim=renderTerms(antiderivTerms(c,'noraise'))+' + C';
        else claim=renderTerms(antiderivTerms(c,'unreduced'))+' + C';
        if(claim===truth) claim=renderTerms(antiderivTerms(c,'truth')); }
      truthText=truth; claimText=claim;
      text=form==='T1'?`the indefinite integral of (${renderPoly(c)}) dx equals ${claim}`
        :`integral of (${renderPoly(c)}) dx = ${claim}`;
    } else if(kind==='invx'){
      const k=nz(-12,12);
      const truth=k===1?'ln|x| + C':k===-1?'-ln|x| + C':`${k} ln|x| + C`;
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*5);
        if(trap===0) claim=k===1?'ln(x) + C':`${k} ln(x) + C`;                // missing abs
        else if(trap===1) claim=truth.replace(' + C','');                     // missing +C
        else if(trap===2) claim=`(${-k}/x) + C`;                              // power rule
        else if(trap===3) claim=(k+1)===1?'ln|x| + C':`${k+1} ln|x| + C`;
        else claim=k===1?'-ln|x| + C':k===-1?'ln|x| + C':`${-k} ln|x| + C`;  // sign
        if(claim===truth) claim=`${k+2} ln|x| + C`; }
      truthText=truth; claimText=claim;
      text=`integral of (${k}/x) dx = ${claim}`;
    } else if(kind==='exp'){
      const k=nz(-9,9);
      const inner=k===1?'e^(x)':k===-1?'e^(-x)':`e^(${k}x)`;
      const truth=k===1?'e^(x) + C':k===-1?'-e^(-x) + C'
        :k>0?`(1/${k})e^(${k}x) + C`:`-(1/${-k})e^(${k}x) + C`;
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*4);
        if(trap===0) claim=k===1?'e^(x) + C':`${k}${inner} + C`;              // derivative
        else if(trap===1) claim=truth.replace(' + C','');                     // missing +C
        else if(trap===2) claim=k+1===0?`e^(${k}x) + C`:`(1/${Math.abs(k+1)})${inner} + C`;
        else claim=truth.startsWith('-')?truth.slice(1):'-'+truth;            // sign
        if(claim===truth) claim=`${inner} + C`; if(claim===truth)claim='-'+truth; }
      truthText=truth; claimText=claim;
      text=`integral of ${inner} dx = ${claim}`;
    } else if(kind==='trigindef'){
      const k=ri(1,12), isSin=rand()<0.5;
      const arg=k===1?'x':`${k}x`;
      const fn=isSin?'sin':'cos', other=isSin?'cos':'sin';
      const truth=isSin
        ?(k===1?'-cos(x) + C':`-(1/${k})cos(${arg}) + C`)
        :(k===1?'sin(x) + C':`(1/${k})sin(${arg}) + C`);
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*5);
        if(trap===0) claim=truth.startsWith('-')?truth.slice(1):'-'+truth;    // sign
        else if(trap===1) claim=isSin?`${k===1?'':k}cos(${arg}) + C`:`-${k===1?'':k}sin(${arg}) + C`; // derivative-ish
        else if(trap===2) claim=isSin?`-${k}cos(${arg}) + C`:`${k}sin(${arg}) + C`; // coeff k
        else if(trap===3) claim=truth.replace(other,fn);                      // swap back
        else claim=truth.replace(' + C','');                                  // missing +C
        if(claim===truth) claim='-'+truth; }
      truthText=truth; claimText=claim;
      text=`integral of ${fn}(${arg}) dx = ${claim}`;
    } else { // deftrig
      const k=ri(1,12), isSin=rand()<0.5;
      const arg=k===1?'x':`${k}x`;
      const fn=isSin?'sin':'cos';
      const truth=isSin?(k%2===1?renderRat(2,k):'0'):'0';
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*4);
        if(trap===0) claim=renderRat(2,k);                                    // parity trap
        else if(trap===1) claim=renderRat(1,k);
        else if(trap===2) claim='2';
        else claim=isSin&&k%2===1?`4/${2*k}`:'-1';                            // unreduced/sign
        if(claim===truth) claim='1'; if(claim===truth)claim='3'; }
      truthText=truth; claimText=claim;
      text=form==='T1'?`the integral from 0 to pi of ${fn}(${arg}) dx equals ${claim}`
        :`integral from 0 to pi of ${fn}(${arg}) dx = ${claim}`;
    }
    const isCons=claimText===truthText;
    if(isCons!==consistent) throw new Error('generator consistency mismatch cap24 '+kind+' '+text+' truth '+truthText);
    tasks.push({text,consistent,truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap23.js').check; system='arena-cap23@6d7984f5'; }
  else { checkFn=require('../app/arena-cap24.js').check; system='arena-cap24'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap24(seed,n,form));
  console.log(JSON.stringify({cap:'cap24',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
