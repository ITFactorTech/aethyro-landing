// Arena composition depth-4 nested-fork pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-compose4-cap20-inequalities.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, fmtSet, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-compose4-baseline-20261229-B', candidate:'arena-compose4-candidate-20261229-C',
  transfer:'arena-compose4-transfer-20261229-T', retention_immediate:'arena-compose4-retention-20261229-R' };
function gcd(a,b){return b?gcd(b,a%b):a;}
function reduce(n,d){const g=gcd(Math.abs(n),d)||1;return [n/g,d/g];}
export function genCompose4(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const stages=['inner-branch','inner-join','outer-branch','outer-join'];
  for(let t=0;t<nTasks;t++){
    const shape=rand()<0.5?'N':'M';
    const consistent=t%2===0;
    const stage=stages[Math.floor(rand()*4)];
    const branch=rand()<0.5?1:2;
    let text, truthDesc, isCons;
    if(shape==='N'){
      const A=2+Math.floor(rand()*8), B=2+Math.floor(rand()*4);
      const C=1+Math.floor(rand()*12), D=2+Math.floor(rand()*11);
      const E=1+Math.floor(rand()*12), F=2+Math.floor(rand()*11);
      const a=2+Math.floor(rand()*98), b=2+Math.floor(rand()*98);
      const V=Math.pow(A,B);
      const [wn,wd]=reduce(C*F+E*D,D*F);
      const [txn,txd]=reduce(V*wd+wn,wd);
      const Y=gcd(a,b);
      const [tjn,tjd]=reduce(txn+Y*txd,txd);
      let claimV=V, cwn=wn, cwd=wd, claimY=Y;
      if(!consistent&&stage==='inner-branch'&&branch===1){ claimV=A*B; if(claimV===V)claimV=V+1; }
      if(!consistent&&stage==='inner-branch'&&branch===2){ [cwn,cwd]=reduce(C+E,D+F); if(cwn*wd===wn*cwd){cwn=wn+1;cwd=wd;} }
      let [xn,xd]=reduce(claimV*cwd+cwn,cwd); // inner join from CLAIMED branches
      if(!consistent&&stage==='inner-join'){ xn=xn+xd; } // +1
      if(!consistent&&stage==='outer-branch'){ claimY=a*b/gcd(a,b); if(claimY===Y)claimY=Y+1; }
      let [jn,jd]=reduce(xn+claimY*xd,xd); // outer join from CLAIMED X,Y
      if(!consistent&&stage==='outer-join'){ jn=jn+jd; }
      isCons = claimV===V && cwn*wd===wn*cwd && xn*txd===txn*xd && claimY===Y && jn*tjd===tjn*jd;
      text=form==='T1'
        ?`nested: inner branch one: ${A} to the power of ${B} equals ${claimV}; inner branch two: ${C}/${D} plus ${E}/${F} equals ${cwn}/${cwd}; inner joined: ${claimV} plus ${cwn}/${cwd} equals ${xn}/${xd}; outer branch: the greatest common divisor of ${a} and ${b} equals ${claimY}; outer joined: ${xn}/${xd} plus ${claimY} equals ${jn}/${jd}`
        :`nested fork: inner fork: ${A}^${B} = ${claimV}; ${C}/${D} + ${E}/${F} = ${cwn}/${cwd}; inner join ${claimV} + ${cwn}/${cwd} = ${xn}/${xd}; outer branch: gcd(${a}, ${b}) = ${claimY}; outer join ${xn}/${xd} + ${claimY} = ${jn}/${jd}`;
      truthDesc=`V=${V}, W=${wn}/${wd}, X=${txn}/${txd}, Y=${Y}, J=${tjn}/${tjd}`;
    } else {
      const s=new Set(); for(let e=0;e<=9;e++) if(rand()<0.4)s.add(e);
      const A=2+Math.floor(rand()*8), B=2+Math.floor(rand()*3);
      const a=2+Math.floor(rand()*29), b=2+Math.floor(rand()*29);
      const V=s.size, W=Math.pow(A,B), X=V*W, Y=a*b/gcd(a,b), J=X+Y;
      let claimV=V, claimW=W, claimY=Y;
      if(!consistent&&stage==='inner-branch'&&branch===1) claimV=V+1;
      if(!consistent&&stage==='inner-branch'&&branch===2){ claimW=A*B; if(claimW===W)claimW=W+1; }
      let claimX=claimV*claimW;
      if(!consistent&&stage==='inner-join') claimX=claimV+claimW===claimX?claimX+1:claimV+claimW;
      if(!consistent&&stage==='outer-branch'){ claimY=gcd(a,b); if(claimY===Y)claimY=Y+1; }
      let claimJ=claimX+claimY;
      if(!consistent&&stage==='outer-join') claimJ=claimX*claimY===claimJ?claimJ+1:claimX*claimY;
      isCons = claimV===V && claimW===W && claimX===X && claimY===Y && claimJ===J;
      text=form==='T1'
        ?`nested: inner branch one: the cardinality of ${fmtSet(s)} equals ${claimV}; inner branch two: ${A} to the power of ${B} equals ${claimW}; inner joined: ${claimV} times ${claimW} equals ${claimX}; outer branch: the least common multiple of ${a} and ${b} equals ${claimY}; outer joined: ${claimX} plus ${claimY} equals ${claimJ}`
        :`nested fork: inner fork: |${fmtSet(s)}| = ${claimV}; ${A}^${B} = ${claimW}; inner join ${claimV} * ${claimW} = ${claimX}; outer branch: lcm(${a}, ${b}) = ${claimY}; outer join ${claimX} + ${claimY} = ${claimJ}`;
      truthDesc=`V=${V}, W=${W}, X=${X}, Y=${Y}, J=${J}`;
    }
    if(isCons!==consistent) throw new Error('generator consistency mismatch '+shape+' '+stage);
    tasks.push({text,consistent,truth:truthDesc});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap19.js').check; system='arena-cap19@b3a64713'; }
  else { checkFn=require('../app/arena-compose4.js').check; system='arena-compose4'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCompose4(seed,n,form));
  console.log(JSON.stringify({cap:'compose4',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
