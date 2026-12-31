// Arena cap23 calculus limits pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap23-limits-capture-audit.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
import { renderPoly } from './arena-cap22.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap23-baseline-20261229-B', candidate:'arena-cap23-candidate-20261229-C',
  transfer:'arena-cap23-transfer-20261229-T', retention_immediate:'arena-cap23-retention-20261229-R' };
const evalPoly=(c,v)=>c.reduce((s,coef,d)=>s+coef*Math.pow(v,d),0);
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
export function renderRat(p,q){ if(q<0){p=-p;q=-q;} const g=gcd(p,q)||1; p/=g;q/=g;
  return q===1?String(p):p+'/'+q; }
const trim=c=>{ const r=c.slice(); while(r.length>1&&r[r.length-1]===0)r.pop(); return r; };
export function genCap23(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['poly','removable','infinity','sin','cos','exp'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const nz=(lo,hi)=>{ let v=0; while(v===0)v=ri(lo,hi); return v; };
  const randPoly=(minDeg,maxDeg)=>{ const deg=ri(minDeg,maxDeg), c=[];
    for(let d=0;d<=deg;d++) c.push(d===deg?nz(-9,9):ri(-9,9)); return c; };
  for(let t=0;t<nTasks;t++){
    let kind=forms[Math.floor(rand()*forms.length)];
    if(form==='T1'&&kind==='cos') kind='sin'; // cos T0 only per prereg
    const consistent=t%2===0;
    let text, truthText, claimText;
    if(kind==='poly'){
      const c=randPoly(1,3), a=ri(-9,9), truth=evalPoly(c,a);
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*3);
        if(trap===0) claim=truth+(rand()<0.5?1:-1)*ri(1,5);
        else if(trap===1){ claim=evalPoly(c,-a); if(claim===truth)claim=truth+2; }
        else { claim=-truth; if(claim===truth)claim=truth+3; } }
      truthText=String(truth); claimText=String(claim);
      text=form==='T1'?`the limit as x approaches ${a} of (${renderPoly(c)}) equals ${claim}`
        :`lim x->${a} (${renderPoly(c)}) = ${claim}`;
    } else if(kind==='removable'){
      // numerator (x-a)(ux+v) expanded, coefficients in [-20,20]
      let a,u,v,c;
      do { a=nz(-6,6); u=nz(-3,3); v=ri(-6,6);
        c=[-a*v, v-a*u, u]; } while(c.some(x=>Math.abs(x)>20));
      const truth=u*a+v; // P'(a)
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*3);
        if(trap===0) claim=0;                       // direct substitution 0/0
        else if(trap===1) claim=truth+(rand()<0.5?1:-1)*ri(1,4);
        else claim=-truth;
        if(claim===truth) claim=truth+2; }
      const den=a<0?`(x + ${Math.abs(a)})`:`(x - ${a})`;
      truthText=String(truth); claimText=String(claim);
      text=form==='T1'?`the limit as x approaches ${a} of (${renderPoly(c)})/${den} equals ${claim}`
        :`lim x->${a} ((${renderPoly(c)})/${den}) = ${claim}`;
    } else if(kind==='infinity'){
      const num=randPoly(1,3), den=randPoly(1,3);
      const dn=trim(num).length-1, dd=trim(den).length-1;
      let truth;
      if(dn<dd) truth='0';
      else if(dn===dd) truth=renderRat(num[dn],den[dd]);
      else truth='does not exist';
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*4);
        if(trap===0&&dn===dd) claim=renderRat(den[dd],num[dn]);       // inverted ratio
        else if(trap===1) claim=truth==='does not exist'?renderRat(num[dn],den[dd]):'does not exist';
        else if(trap===2&&dn===dd){ const g=ri(2,4);                  // unreduced
          claim=(num[dn]*g)+'/'+(den[dd]*g); if(den[dd]*g<0)claim=(-num[dn]*g)+'/'+(-den[dd]*g); }
        else claim=truth==='0'?'1':truth==='does not exist'?'inf':renderRat(-num[dn],den[dd]);
        if(claim===truth) claim=truth==='0'?'2':'0'; }
      truthText=truth; claimText=claim;
      text=form==='T1'
        ?`the limit as x approaches infinity of (${renderPoly(num)})/(${renderPoly(den)}) equals ${claim}`
        :`lim x->inf ((${renderPoly(num)})/(${renderPoly(den)})) = ${claim}`;
    } else if(kind==='sin'){
      const k=nz(-12,12), truth=k;
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*3);
        claim=trap===0?1:trap===1?k*k:-k;
        if(claim===truth) claim=truth+1; }
      const inner=k===1?'sin(x)':k===-1?'sin(-x)':`sin(${k}x)`;
      truthText=String(truth); claimText=String(claim);
      text=form==='T1'?`the limit as x approaches 0 of ${inner}/x equals ${claim}`
        :`lim x->0 ${inner}/x = ${claim}`;
    } else if(kind==='cos'){
      const k=ri(1,12), truth=renderRat(k*k,2);
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*3);
        claim=trap===0?renderRat(k,2):trap===1?'0':renderRat(k*k,4);
        if(claim===truth) claim=renderRat(k*k+2,2); }
      const inner=k===1?'cos(x)':`cos(${k}x)`;
      truthText=truth; claimText=claim;
      text=`lim x->0 (1 - ${inner})/x^2 = ${claim}`;
    } else { // exp
      const k=nz(-9,9);
      const truth=k===1?'e':'e^'+k;
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*3);
        claim=trap===0?'1':trap===1?'e':'e^'+(k+1);
        if(claim===truth) claim='e^'+(k+2); }
      const inner=k<0?`(1 - ${Math.abs(k)}/x)^x`:`(1 + ${k}/x)^x`;
      truthText=truth; claimText=claim;
      text=form==='T1'?`the limit as x approaches infinity of ${inner} equals ${claim}`
        :`lim x->inf ${inner} = ${claim}`;
    }
    const isCons=claimText===truthText;
    if(isCons!==consistent) throw new Error('generator consistency mismatch cap23 '+kind+' '+text+' truth '+truthText);
    tasks.push({text,consistent,truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap22.js').check; system='arena-cap22@87e33b31'; }
  else { checkFn=require('../app/arena-cap23.js').check; system='arena-cap23'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap23(seed,n,form));
  console.log(JSON.stringify({cap:'cap23',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
