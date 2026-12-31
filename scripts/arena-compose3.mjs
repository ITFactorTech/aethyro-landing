// Arena composition depth-3 branching-join pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-compose3-cap19-number-theory.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, fmtSet, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-compose3-baseline-20261229-B', candidate:'arena-compose3-candidate-20261229-C',
  transfer:'arena-compose3-transfer-20261229-T', retention_immediate:'arena-compose3-retention-20261229-R' };
function gcd(a,b){return b?gcd(b,a%b):a;}
function reduce(n,d){const g=gcd(Math.abs(n),d)||1;return [n/g,d/g];}
export function genCompose3(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  for(let t=0;t<nTasks;t++){
    const shape=rand()<0.5?'F':'G';
    const consistent=t%2===0;
    const trapKind=rand()<0.5?'propagation':'join';
    const branch=rand()<0.5?1:2;
    let text, truthDesc;
    if(shape==='F'){
      const A=2+Math.floor(rand()*8), B=2+Math.floor(rand()*4);
      const C=1+Math.floor(rand()*12), D=2+Math.floor(rand()*11);
      const E=1+Math.floor(rand()*12), F=2+Math.floor(rand()*11);
      const V=Math.pow(A,B);
      const [wn,wd]=reduce(C*F+E*D,D*F);
      let claimV=V, cwn=wn, cwd=wd;
      if(!consistent&&trapKind==='propagation'&&branch===1){ claimV=A*B; if(claimV===V)claimV=V+1; }
      if(!consistent&&trapKind==='propagation'&&branch===2){ [cwn,cwd]=reduce(C+E,D+F); if(cwn*wd===wn*cwd){cwn=wn+1;cwd=wd;} }
      let [jn,jd]=reduce(claimV*cwd+cwn,cwd); // join from CLAIMED branches
      if(!consistent&&trapKind==='join'){ jn=jn+jd; } // +1, verified below
      const [tjn,tjd]=reduce(V*wd+wn,wd);
      const isCons = claimV===V && cwn*wd===wn*cwd && jn*tjd===tjn*jd;
      if(isCons!==consistent) throw new Error('generator consistency mismatch F');
      text=form==='T1'
        ?`branch one: ${A} to the power of ${B} equals ${claimV}; branch two: ${C}/${D} plus ${E}/${F} equals ${cwn}/${cwd}; joined: ${claimV} plus ${cwn}/${cwd} equals ${jn}/${jd}`
        :`fork: ${A}^${B} = ${claimV}; ${C}/${D} + ${E}/${F} = ${cwn}/${cwd}; join ${claimV} + ${cwn}/${cwd} = ${jn}/${jd}`;
      truthDesc=`V=${V}, W=${wn}/${wd}, join=${tjn}/${tjd}`;
    } else {
      const s=new Set(); for(let e=0;e<=9;e++) if(rand()<0.4)s.add(e);
      const A=2+Math.floor(rand()*8), B=2+Math.floor(rand()*3);
      const V=s.size, W=Math.pow(A,B);
      let claimV=V, claimW=W;
      if(!consistent&&trapKind==='propagation'&&branch===1) claimV=V+1;
      if(!consistent&&trapKind==='propagation'&&branch===2){ claimW=A*B; if(claimW===W)claimW=W+1; }
      let J=claimV*claimW;
      if(!consistent&&trapKind==='join') J=V+W===V*W?J+1:V+W;
      const isCons = claimV===V && claimW===W && J===V*W;
      if(isCons!==consistent) throw new Error('generator consistency mismatch G');
      text=form==='T1'
        ?`branch one: the cardinality of ${fmtSet(s)} equals ${claimV}; branch two: ${A} to the power of ${B} equals ${claimW}; joined: ${claimV} times ${claimW} equals ${J}`
        :`fork: |${fmtSet(s)}| = ${claimV}; ${A}^${B} = ${claimW}; join ${claimV} * ${claimW} = ${J}`;
      truthDesc=`V=${V}, W=${W}, join=${V*W}`;
    }
    tasks.push({text,consistent,truth:truthDesc});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap18.js').check; system='arena-cap18@41bd1844'; }
  else { checkFn=require('../app/arena-compose3.js').check; system='arena-compose3'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCompose3(seed,n,form));
  console.log(JSON.stringify({cap:'compose3',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
