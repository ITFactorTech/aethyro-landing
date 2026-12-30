// Arena cap36 information theory pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap36-information-theory.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap36-baseline-20261229-B', candidate:'arena-cap36-candidate-20261229-C',
  transfer:'arena-cap36-transfer-20261229-T', retention_immediate:'arena-cap36-retention-20261229-R' };
// Exact rationals as [num, den], den > 0, reduced.
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
export const rat=(n,d=1)=>{ if(d<0){n=-n;d=-d;} const g=gcd(n,d)||1; return [n/g,d/g]; };
const add=(x,y)=>rat(x[0]*y[1]+y[0]*x[1],x[1]*y[1]);
const sub=(x,y)=>rat(x[0]*y[1]-y[0]*x[1],x[1]*y[1]);
const mul=(x,y)=>rat(x[0]*y[0],x[1]*y[1]);
const eq=(x,y)=>x[0]===y[0]&&x[1]===y[1];
export const fmtRat=x=>x[1]===1?String(x[0]):`${x[0]}/${x[1]}`;
const pow2rat=a=>rat(1,2**a); // probability 2^-a
const fmtProb=a=>a===0?'1':`1/${2**a}`;
// Entropy of dyadic distribution given exponents a_i (p_i = 2^-a_i).
const entropy=exps=>exps.reduce((s,a)=>add(s,mul(rat(a),pow2rat(a))),rat(0));

export function genCap36(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['entropy','selfinfo','kl','condent','kraft','avglen','bec'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  // Dyadic distribution: split unit mass into k power-of-two parts.
  const dist=k=>{ let parts=[0]; // exponents
    while(parts.length<k){ const idx=parts.map((a,i)=>i).filter(i=>parts[i]<4);
      if(!idx.length) break; const i=pick(idx); const a=parts[i];
      parts.splice(i,1,a+1,a+1); }
    return parts.sort((x,y)=>x-y); };
  const trap=(truth,cands)=>{ const w=cands.filter(v=>v&&!eq(v,truth));
    if(!w.length) throw new Error('no trap'); return pick(w); };
  const fmtDist=exps=>`(${exps.map(fmtProb).join(', ')})`;
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    let text,truth,claim;
    if(kind==='entropy'){
      const k=ri(2,4), exps=dist(k), H=entropy(exps); truth=H;
      const sump2=exps.reduce((s,a)=>add(s,pow2rat(2*a)),rat(0));
      const meanA=rat(exps.reduce((s,a)=>s+a,0),k);
      claim=consistent?H:trap(H,[(k===2||k===4)?rat(Math.log2(k)):null,sump2,rat(-H[0],H[1]),add(H,rat(1,2)),meanA]);
      text=form==='T1'?`the entropy of the distribution ${fmtDist(exps)} equals ${fmtRat(claim)} bits`
                      :`entropy of distribution ${fmtDist(exps)} = ${fmtRat(claim)} bits`;
    } else if(kind==='selfinfo'){
      const k=ri(0,6); truth=rat(k);
      claim=consistent?truth:trap(truth,[rat(k-1),rat(k+1),rat(2**k),pow2rat(k)]);
      text=form==='T1'?`the self-information of an event with probability ${fmtProb(k)} equals ${fmtRat(claim)} bits`
                      :`self-information of event with probability ${fmtProb(k)} = ${fmtRat(claim)} bits`;
    } else if(kind==='kl'){
      const k=ri(2,3); let P,Q,D,rev;
      for(let tries=0;;tries++){ P=dist(k); Q=dist(k);
        D=P.reduce((s,a,i)=>add(s,mul(pow2rat(a),rat(Q[i]-a))),rat(0));
        rev=Q.reduce((s,b,i)=>add(s,mul(pow2rat(b),rat(P[i]-b))),rat(0));
        const cands=[rev,sub(entropy(P),entropy(Q)),add(entropy(P),entropy(Q)),add(D,rat(1,2))];
        if(cands.some(v=>!eq(v,D))||tries>20) break; }
      truth=D;
      claim=consistent?D:trap(D,[rev,sub(entropy(P),entropy(Q)),add(entropy(P),entropy(Q)),add(D,rat(1,2))]);
      text=form==='T1'?`the KL divergence from P=${fmtDist(P)} to Q=${fmtDist(Q)} equals ${fmtRat(claim)} bits`
                      :`KL divergence from P=${fmtDist(P)} to Q=${fmtDist(Q)} = ${fmtRat(claim)} bits`;
    } else if(kind==='condent'){
      // 2x2 joint, entries 0 or 2^-a, denominator 16; row sums must
      // be dyadic counts so H(Y|X) is exact rational.
      const vals=[0,1,2,4,8,16], joints=[];
      for(const a of vals)for(const b of vals)for(const c of vals)for(const d of vals)
        if(a+b+c+d===16&&[1,2,4,8].includes(a+b)&&[1,2,4,8].includes(c+d)) joints.push([a,b,c,d]);
      const J=pick(joints);
      const exps=J.map(v=>v===0?null:4-Math.log2(v)); // p=v/16=2^-a
      const Hxy=entropy(exps.filter(a=>a!==null));
      const rowExps=[J[0]+J[1],J[2]+J[3]].map(v=>4-Math.log2(v));
      const colSums=[J[0]+J[2],J[1]+J[3]];
      const Hx=entropy(rowExps);
      const Hy=colSums.every(v=>[1,2,4,8,16].includes(v))
        ?entropy(colSums.map(v=>4-Math.log2(v))):null;
      const truthV=sub(Hxy,Hx); truth=truthV;
      claim=consistent?truthV:trap(truthV,[Hy?sub(Hxy,Hy):null,Hxy,Hy,Hx,add(truthV,rat(1,2))]);
      const cell=v=>v===0?'0':fmtProb(4-Math.log2(v));
      const joint=`((${cell(J[0])}, ${cell(J[1])}), (${cell(J[2])}, ${cell(J[3])}))`;
      text=form==='T1'?`the conditional entropy H(Y|X) for the joint distribution ${joint} equals ${fmtRat(claim)} bits`
                      :`conditional entropy H(Y|X) for joint distribution ${joint} = ${fmtRat(claim)} bits`;
    } else if(kind==='kraft'){
      const k=ri(2,5), lens=Array.from({length:k},()=>ri(1,5));
      const K=lens.reduce((s,l)=>add(s,pow2rat(l)),rat(0)); truth=K;
      const sumInv=lens.reduce((s,l)=>add(s,rat(1,l)),rat(0));
      claim=consistent?K:trap(K,[mul(K,rat(2)),sumInv,rat(k,2**Math.max(...lens)),add(K,rat(1,2)),sub(K,rat(1,2))]);
      text=form==='T1'?`the Kraft sum for code lengths (${lens.join(', ')}) equals ${fmtRat(claim)}`
                      :`Kraft sum for code lengths (${lens.join(', ')}) = ${fmtRat(claim)}`;
    } else if(kind==='avglen'){
      const k=ri(2,4), exps=dist(k), lens=Array.from({length:k},()=>ri(1,5));
      const L=exps.reduce((s,a,i)=>add(s,mul(rat(lens[i]),pow2rat(a))),rat(0)); truth=L;
      const mean=rat(lens.reduce((s,l)=>s+l,0),k);
      claim=consistent?L:trap(L,[mean,entropy(exps),rat(Math.max(...lens)),rat(Math.min(...lens)),add(L,rat(1,2))]);
      text=form==='T1'?`the average code length for probabilities ${fmtDist(exps)} and lengths (${lens.join(', ')}) equals ${fmtRat(claim)} bits`
                      :`average code length for probabilities ${fmtDist(exps)} and lengths (${lens.join(', ')}) = ${fmtRat(claim)} bits`;
    } else {
      const eExp=pick([0,1,2,3,4,null]); // null => e=0
      const e=eExp===null?rat(0):pow2rat(eExp);
      const C=sub(rat(1),e); truth=C;
      const He=(eExp===null||eExp===0)?rat(0):eExp===1?rat(1):null;
      const clamped=C[0]*2<C[1]?add(C,rat(1,2)):rat(1);
      claim=consistent?C:trap(C,[e,sub(rat(1),mul(e,rat(2))),He,clamped]);
      const eStr=eExp===null?'0':fmtProb(eExp);
      text=form==='T1'?`the capacity of a binary erasure channel with erasure probability ${eStr} equals ${fmtRat(claim)} bits per use`
                      :`capacity of binary erasure channel with erasure probability ${eStr} = ${fmtRat(claim)} bits per use`;
    }
    tasks.push({text,consistent:eq(claim,truth),truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn,system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap35.js').check; system='arena-cap35@34dc7e9f'; }
  else { checkFn=require('../app/arena-cap36.js').check; system='arena-cap36'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap36(seed,n,form));
  console.log(JSON.stringify({cap:'cap36',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
