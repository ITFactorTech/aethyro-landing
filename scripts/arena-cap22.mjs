// Arena cap22 polynomials pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap22-polynomials-router-design.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap22-baseline-20261229-B', candidate:'arena-cap22-candidate-20261229-C',
  transfer:'arena-cap22-transfer-20261229-T', retention_immediate:'arena-cap22-retention-20261229-R',
  candidate2:'arena-cap22-candidate2-20261229-C2', transfer2:'arena-cap22-transfer2-20261229-T2',
  retention2:'arena-cap22-retention2-20261229-R2' };
// coefficients low->high
export function renderPoly(c){
  const terms=[];
  for(let d=c.length-1;d>=0;d--){ const v=c[d]; if(!v) continue;
    const mag=Math.abs(v);
    let body;
    if(d===0) body=String(mag);
    else if(d===1) body=(mag===1?'x':mag+'x');
    else body=(mag===1?'x^'+d:mag+'x^'+d);
    terms.push({neg:v<0,body});
  }
  if(!terms.length) return '0';
  return terms.map((t,i)=> i===0 ? (t.neg?'-':'')+t.body : (t.neg?' - ':' + ')+t.body).join('');
}
const evalPoly=(c,v)=>c.reduce((s,coef,d)=>s+coef*Math.pow(v,d),0);
const trim=c=>{ const r=c.slice(); while(r.length>1&&r[r.length-1]===0)r.pop(); return r; };
const eqPoly=(a,b)=>{ const x=trim(a),y=trim(b); return x.length===y.length&&x.every((v,i)=>v===y[i]); };
export function genCap22(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['expand','evaluate','addsub','derivative','root'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const nz=(lo,hi)=>{ let v=0; while(v===0)v=ri(lo,hi); return v; };
  const randPoly=()=>{ const deg=ri(1,3), c=[];
    for(let d=0;d<=deg;d++) c.push(d===deg?nz(-9,9):ri(-9,9)); return c; };
  const signed=a=>a<0?' - '+Math.abs(a):' + '+a;
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    let text, isCons;
    if(kind==='expand'){
      const a=nz(-12,12), b=nz(-12,12);
      const truth=[a*b,a+b,1];
      let claim=truth.slice(), claimText=null;
      if(!consistent){ const trap=Math.floor(rand()*4);
        if(trap===0) claim=[-a*b,a+b,1];
        else if(trap===1) claim=[a*b,a-b,1];
        else if(trap===2) claim=[a*b,0,1];
        else claimText=renderPoly([truth[0]])+' + '+renderPoly([0,truth[1],1]).replace('x^2','1x^2');
        if(trap<3&&eqPoly(claim,truth)) claim=[a*b,a+b+1,1];
      }
      const lhs=`(x${signed(a)})(x${signed(b)})`;
      const rhs=claimText||renderPoly(claim);
      isCons=claimText?false:eqPoly(claim,truth);
      text=form==='T1'?`the expansion of ${lhs} equals ${rhs}`:`${lhs} = ${rhs}`;
    } else if(kind==='evaluate'){
      const c=randPoly(), v=nz(-9,9), truth=evalPoly(c,v);
      let claim=truth;
      if(!consistent){ const trap=Math.floor(rand()*3);
        if(trap===0) claim=truth+ (rand()<0.5?1:-1)*ri(1,5);
        else if(trap===1){ // sign error: evaluate at -v
          claim=evalPoly(c,-v); if(claim===truth)claim=truth+2; }
        else { claim=-truth; if(claim===truth)claim=truth+3; } }
      isCons=claim===truth;
      text=form==='T1'?`evaluating ${renderPoly(c)} at x equals ${v} gives ${claim}`
        :`${renderPoly(c)} at x = ${v} equals ${claim}`;
    } else if(kind==='addsub'){
      const p=randPoly(), q=randPoly(), sub=rand()<0.5;
      const len=Math.max(p.length,q.length), truth=[];
      for(let d=0;d<len;d++) truth.push((p[d]||0)+(sub?-1:1)*(q[d]||0));
      let claim=trim(truth), claimText=null;
      if(!consistent){ const trap=Math.floor(rand()*3);
        if(trap===0){ claim=[]; // swapped operation
          for(let d=0;d<len;d++) claim.push((p[d]||0)+(sub?1:-1)*(q[d]||0));
          claim=trim(claim); if(eqPoly(claim,truth)){claim=truth.slice();claim[0]+=1;} }
        else if(trap===1){ claim=truth.slice(); claim[0]+= (rand()<0.5?1:-1); claim=trim(claim); }
        else { // non-canonical: constant term first
          const rest=renderPoly(truth.map((v,d)=>d===0?0:v));
          claimText=truth[0]+' + '+rest;
          if(truth[0]===0||rest==='0') claimText=renderPoly(truth)+' + 0x';
        } }
      const rhs=claimText||renderPoly(claim);
      isCons=claimText?false:eqPoly(claim,truth);
      text=form==='T1'
        ?`the ${sub?'difference':'sum'} of (${renderPoly(p)}) and (${renderPoly(q)}) equals ${rhs}`
        :`(${renderPoly(p)}) ${sub?'-':'+'} (${renderPoly(q)}) = ${rhs}`;
    } else if(kind==='derivative'){
      const c=randPoly();
      const truth=trim(c.map((v,d)=>d===0?0:v*d).slice(1).length?c.slice(1).map((v,i)=>v*(i+1)):[0]);
      let claim=truth, claimText=null;
      if(!consistent){ const trap=Math.floor(rand()*3);
        if(trap===0){ claim=trim(c.slice(1)); // forgot exponent multiply
          if(eqPoly(claim,truth)){claim=truth.slice();claim[0]+=1;} }
        else if(trap===1){ claim=truth.slice(); claim[0]=(claim[0]||0)+c[0]; // kept constant
          claim=trim(claim); if(eqPoly(claim,truth)){claim=truth.slice();claim[0]+=1;} }
        else claimText=renderPoly(truth).replace(/(^| )x(\^| |$)/,'$11x$2');
          if(claimText===renderPoly(truth)) claimText=renderPoly(truth)+' + 0x';
      }
      const rhs=claimText||renderPoly(claim);
      isCons=claimText?false:eqPoly(claim,truth);
      text=form==='T1'?`the derivative of ${renderPoly(c)} equals ${rhs}`
        :`derivative of ${renderPoly(c)} = ${rhs}`;
    } else { // root: monic quadratic, coefficients inside [-20,20] scope
      let r1=nz(-12,12), r2=nz(-12,12);
      while(Math.abs(r1*r2)>20||Math.abs(r1+r2)>20){ r1=nz(-12,12); r2=nz(-12,12); }
      const c=[r1*r2,-(r1+r2),1];
      let claimR=r1;
      if(!consistent){ const trap=Math.floor(rand()*2);
        claimR=trap===0?-r1:r1+(rand()<0.5?1:-1);
        if(Math.abs(claimR)>12||evalPoly(c,claimR)===0) claimR=-r1;
        if(evalPoly(c,claimR)===0){ for(let cand=-12;cand<=12;cand++)
          if(evalPoly(c,cand)!==0){ claimR=cand; break; } } }
      isCons=evalPoly(c,claimR)===0;
      text=form==='T1'?`${claimR} is a root of the polynomial ${renderPoly(c)}`
        :`x = ${claimR} is a root of ${renderPoly(c)}`;
    }
    if(isCons!==consistent) throw new Error('generator consistency mismatch cap22 '+kind+' '+text);
    tasks.push({text,consistent,truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap21.js').check; system='arena-cap21@6beeb0b5'; }
  else { checkFn=require('../app/arena-cap22.js').check; system='arena-cap22'; }
  const form=(arm==='transfer'||arm==='transfer2')?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate'||arm==='candidate2')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap22(seed,n,form));
  console.log(JSON.stringify({cap:'cap22',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
