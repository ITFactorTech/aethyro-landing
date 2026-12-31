// Arena composition depth-2 (chained-result) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-compose2-cap18-logic.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, fmtSet, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-compose2-baseline-20261229-B', candidate:'arena-compose2-candidate-20261229-C',
  transfer:'arena-compose2-transfer-20261229-T', retention_immediate:'arena-compose2-retention-20261229-R' };
function gcd(a,b){return b?gcd(b,a%b):a;}
function reduce(n,d){const g=gcd(Math.abs(n),d)||1;return [n/g,d/g];}
export function genCompose2(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  for(let t=0;t<nTasks;t++){
    const shape=rand()<0.5?'E':'S';
    const consistent=t%2===0;
    const trapKind=rand()<0.5?'propagation':'final';
    let text, truthDesc;
    if(shape==='E'){
      const A=2+Math.floor(rand()*8), B=2+Math.floor(rand()*5);
      const C=1+Math.floor(rand()*12), D=2+Math.floor(rand()*11);
      const V=Math.pow(A,B);
      const [tn,td]=reduce(V*D+C,D);
      let claimV=V, cn=tn, cd=td;
      if(!consistent&&trapKind==='propagation'){
        claimV=A*B; if(claimV===V)claimV=V+1;
        [cn,cd]=reduce(claimV*D+C,D); // final correct FROM WRONG V
      } else if(!consistent){
        cn=V+C; cd=D+1; // mediant-style
        if(cn*td===tn*cd){cn=tn+1;cd=td;}
      }
      if(!consistent&&claimV===V&&cn*td===tn*cd) throw new Error('consistent trap emitted');
      text=form==='T1'
        ?`first ${A} to the power of ${B} equals ${claimV}, then ${claimV} plus ${C}/${D} equals ${cn}/${cd}`
        :`chain: ${A}^${B} = ${claimV} then ${claimV} + ${C}/${D} = ${cn}/${cd}`;
      truthDesc=`V=${V}, final=${tn}/${td}`;
    } else {
      const s=new Set(); for(let e=0;e<=9;e++) if(rand()<0.4)s.add(e);
      const B=2+Math.floor(rand()*3), V=s.size, W=Math.pow(V,B);
      let claimV=V, claimW=W;
      if(!consistent&&trapKind==='propagation'){
        claimV=V+1; claimW=Math.pow(claimV,B);
      } else if(!consistent){
        claimW=V*B; if(claimW===W)claimW=W+1;
      }
      if(!consistent&&claimV===V&&claimW===W) throw new Error('consistent trap emitted');
      text=form==='T1'
        ?`first the cardinality of ${fmtSet(s)} equals ${claimV}, then ${claimV} to the power of ${B} equals ${claimW}`
        :`chain: |${fmtSet(s)}| = ${claimV} then ${claimV}^${B} = ${claimW}`;
      truthDesc=`V=${V}, final=${W}`;
    }
    tasks.push({text,consistent,truth:truthDesc});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-compose.js').check; system='arena-compose@3e3d4376'; }
  else { checkFn=require('../app/arena-compose2.js').check; system='arena-compose2'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCompose2(seed,n,form));
  console.log(JSON.stringify({cap:'compose2',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
