// Arena cap26 linear algebra systems pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap26-linalg-router-shadow-prereg.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap26-baseline-20261229-B', candidate:'arena-cap26-candidate-20261229-C',
  transfer:'arena-cap26-transfer-20261229-T', retention_immediate:'arena-cap26-retention-20261229-R' };
export function renderEq(terms){ // [[coef,'x'],...] nonzero coefs, canonical
  return terms.map(([c,v],i)=>{
    const mag=Math.abs(c), body=(mag===1?'':mag)+v;
    return i===0 ? (c<0?'-':'')+body : (c<0?' - ':' + ')+body;
  }).join('');
}
const mat2=m=>`[[${m[0][0]}, ${m[0][1]}], [${m[1][0]}, ${m[1][1]}]]`;
const mat3=m=>'['+m.map(r=>'['+r.join(', ')+']').join(', ')+']';
export function genCap26(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['sys2','sys3','det2','det3','matvec','matmat'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const nz=(lo,hi)=>{ let v=0; while(v===0)v=ri(lo,hi); return v; };
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    let text, truth;
    const pick=arr=>arr[Math.floor(rand()*arr.length)];
    if(kind==='sys2'){
      let a,b,c,d,X,Y,det;
      do{ a=nz(-9,9);b=nz(-9,9);c=nz(-9,9);d=nz(-9,9);det=a*d-b*c; }while(det===0);
      X=ri(-12,12); Y=ri(-12,12);
      const e=a*X+b*Y, f=c*X+d*Y;
      const eqs=`${renderEq([[a,'x'],[b,'y']])} = ${e} and ${renderEq([[c,'x'],[d,'y']])} = ${f}`;
      truth=`x = ${X}, y = ${Y}`;
      let claim=truth;
      if(!consistent) claim=pick([`x = ${Y}, y = ${X}`,`x = ${X+1}, y = ${Y}`,
        `x = ${X}, y = ${-Y}`,`x = ${X}, y = ${Y-1}`,`x = ${-X}, y = ${Y}`,
        `x = ${e}, y = ${f}`]);
      if(claim===truth) claim=`x = ${X+2}, y = ${Y}`;
      text=form==='T1'?`the solution of system ${eqs} is x equals ${claim.slice(4).replace(', y =',', y equals')}`
        :`solution of system ${eqs} is ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='sys3'){
      const a=nz(-9,9),b=nz(-9,9),c=nz(-9,9),d=nz(-9,9),g=nz(-9,9),h=nz(-9,9);
      const X=ri(-12,12),Y=ri(-12,12),Z=ri(-12,12);
      const e=a*X+b*Y+c*Z, f=d*Y+g*Z, k=h*Z;
      const eqs=`${renderEq([[a,'x'],[b,'y'],[c,'z']])} = ${e} and ${renderEq([[d,'y'],[g,'z']])} = ${f} and ${renderEq([[h,'z']])} = ${k}`;
      truth=`x = ${X}, y = ${Y}, z = ${Z}`;
      let claim=truth;
      if(!consistent) claim=pick([`x = ${Z}, y = ${Y}, z = ${X}`,`x = ${X}, y = ${Y+1}, z = ${Z}`,
        `x = ${X}, y = ${Y}, z = ${-Z}`,`x = ${e}, y = ${f}, z = ${k}`,
        `x = ${X-1}, y = ${Y}, z = ${Z}`,`x = ${X}, y = ${-Y}, z = ${Z}`]);
      if(claim===truth) claim=`x = ${X+2}, y = ${Y}, z = ${Z}`;
      text=form==='T1'?`the solution of system ${eqs} is x equals ${claim.slice(4).replace(', y =',', y equals').replace(', z =',', z equals')}`
        :`solution of system ${eqs} is ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='det2'){
      const a=ri(-12,12),b=ri(-12,12),c=ri(-12,12),d=ri(-12,12);
      const V=a*d-b*c; truth=String(V);
      let claim=truth;
      if(!consistent) claim=String(pick([a*d+b*c,a*d,-b*c,-V,a+d,V+1]));
      if(claim===truth) claim=String(V+2);
      text=form==='T1'?`the determinant of ${mat2([[a,b],[c,d]])} equals ${claim}`
        :`determinant of ${mat2([[a,b],[c,d]])} = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='det3'){
      const m=Array.from({length:3},()=>Array.from({length:3},()=>ri(-6,6)));
      const [[a,b,c],[d,e,f],[g,h,i]]=m;
      const V=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g); truth=String(V);
      let claim=truth;
      if(!consistent) claim=String(pick([-V,a*e*i,
        a*(e*i-f*h)+b*(d*i-f*g)+c*(d*h-e*g),a+e+i,V+1,V-1]));
      if(claim===truth) claim=String(V+2);
      text=form==='T1'?`the determinant of ${mat3(m)} equals ${claim}`
        :`determinant of ${mat3(m)} = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='matvec'){
      const a=ri(-12,12),b=ri(-12,12),c=ri(-12,12),d=ri(-12,12),u=ri(-12,12),v=ri(-12,12);
      const p=a*u+b*v, q=c*u+d*v; truth=`[${p}, ${q}]`;
      let claim=truth;
      if(!consistent) claim=pick([`[${a*u}, ${d*v}]`,`[${q}, ${p}]`,`[${-p}, ${q}]`,
        `[${a*u+c*v}, ${b*u+d*v}]`,`[${a+b}, ${c+d}]`,`[${p}, ${q+1}]`]);
      if(claim===truth) claim=`[${p+2}, ${q}]`;
      text=form==='T1'?`matrix ${mat2([[a,b],[c,d]])} times vector [${u}, ${v}] equals ${claim}`
        :`matrix ${mat2([[a,b],[c,d]])} times vector [${u}, ${v}] = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    // matmat
    const A=[[ri(-9,9),ri(-9,9)],[ri(-9,9),ri(-9,9)]];
    const B=[[ri(-9,9),ri(-9,9)],[ri(-9,9),ri(-9,9)]];
    const mul=(M,N)=>[[M[0][0]*N[0][0]+M[0][1]*N[1][0],M[0][0]*N[0][1]+M[0][1]*N[1][1]],
                      [M[1][0]*N[0][0]+M[1][1]*N[1][0],M[1][0]*N[0][1]+M[1][1]*N[1][1]]];
    const C=mul(A,B); truth=mat2(C);
    let claim=truth;
    if(!consistent) claim=pick([
      mat2([[A[0][0]*B[0][0],A[0][1]*B[0][1]],[A[1][0]*B[1][0],A[1][1]*B[1][1]]]),
      mat2(mul(B,A)), mat2([[C[0][0],C[1][0]],[C[0][1],C[1][1]]]),
      mat2([[-C[0][0],C[0][1]],[C[1][0],C[1][1]]]),
      mat2([[C[0][0],0],[0,C[1][1]]]),
      mat2([[C[0][0]+1,C[0][1]],[C[1][0],C[1][1]]])]);
    if(claim===truth) claim=mat2([[C[0][0]+2,C[0][1]],[C[1][0],C[1][1]]]);
    text=form==='T1'?`matrix ${mat2(A)} times matrix ${mat2(B)} equals ${claim}`
      :`matrix ${mat2(A)} times matrix ${mat2(B)} = ${claim}`;
    tasks.push({text,consistent:claim===truth,truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap25.js').check; system='arena-cap25@0e5fb5ce'; }
  else { checkFn=require('../app/arena-cap26.js').check; system='arena-cap26'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap26(seed,n,form));
  console.log(JSON.stringify({cap:'cap26',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
