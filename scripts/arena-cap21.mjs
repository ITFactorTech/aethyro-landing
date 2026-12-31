// Arena cap21 modular-arithmetic pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-compose5-cap21-modular.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap21-baseline-20261229-B', candidate:'arena-cap21-candidate-20261229-C',
  transfer:'arena-cap21-transfer-20261229-T', retention_immediate:'arena-cap21-retention-20261229-R' };
function gcd(a,b){a=Math.abs(a);b=Math.abs(b);return b?gcd(b,a%b):a;}
const mod=(a,m)=>((a%m)+m)%m;
function inverse(a,m){ for(let r=0;r<m;r++) if(mod(a*r,m)===1) return r; return null; }
export function genCap21(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['remainder','congruence','add','multiply','inverse'];
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const m=2+Math.floor(rand()*96); // 2..97
    let a=Math.floor(rand()*19999)-9999;
    let b=Math.floor(rand()*19999)-9999;
    const consistent=t%2===0;
    let text, isCons;
    if(kind==='remainder'){
      const r=mod(a,m); let claim=r;
      if(!consistent){ const trap=Math.floor(rand()*3);
        if(trap===0) claim=r+1<m?r+1:r-1;
        else if(trap===1) claim=r+m;
        else claim=a<0&&r!==0?r-m:(r===0?m:r-1); }
      isCons=claim===r;
      text=form==='T1'?`${a} modulo ${m} equals ${claim}`:`${a} mod ${m} = ${claim}`;
    } else if(kind==='congruence'){
      const r=mod(a,m);
      b=r+m*(Math.floor(rand()*41)-20); if(b>9999)b=r; if(b<-9999)b=r;
      let claimB=b;
      if(!consistent) claimB=b+(rand()<0.5?1:-1);
      isCons=mod(a,m)===mod(claimB,m);
      text=form==='T1'?`${a} is congruent to ${claimB} modulo ${m}`:`${a} congruent ${claimB} (mod ${m})`;
    } else if(kind==='add'||kind==='multiply'){
      const r=kind==='add'?mod(a+b,m):mod(a*b,m); let claim=r;
      if(!consistent){ const trap=Math.floor(rand()*3);
        if(trap===0) claim=r+1<m?r+1:r-1;
        else if(trap===1) claim=r+m;
        else { const wrong=kind==='add'?mod(a*b,m):mod(a+b,m);
          claim=wrong!==r?wrong:(r+1<m?r+1:r-1); } }
      isCons=claim===r;
      const sym=kind==='add'?'+':'*';
      text=form==='T1'
        ?`the ${kind==='add'?'sum':'product'} of ${a} and ${b} modulo ${m} equals ${claim}`
        :`(${a} ${sym} ${b}) mod ${m} = ${claim}`;
    } else { // inverse; half the draws force coprime, half may not
      a=Math.floor(rand()*199)-99; if(a===0)a=1;
      const inv=inverse(a,m); let claim;
      if(consistent){
        if(inv===null){ a=1; claim=1; } else claim=inv;
        isCons=true;
      } else {
        if(inv===null){ claim=Math.floor(rand()*m); }
        else { const trap=Math.floor(rand()*3);
          if(trap===0) claim=inv+1<m?inv+1:inv-1;
          else if(trap===1) claim=inv+m;
          else { claim=mod(a,m); if(claim===inv)claim=m-inv===inv?inv+1<m?inv+1:inv-1:m-inv; } }
        isCons=claim>=0&&claim<m&&mod(a*claim,m)===1;
      }
      text=form==='T1'?`the modular inverse of ${a} modulo ${m} is ${claim}`
        :`inverse of ${a} modulo ${m} = ${claim}`;
    }
    if(isCons!==consistent) throw new Error('generator consistency mismatch cap21 '+kind);
    tasks.push({text,consistent,truth:kind+' mod '+m});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-compose5.js').check; system='arena-compose5@85bcf07a'; }
  else { checkFn=require('../app/arena-cap21.js').check; system='arena-cap21'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap21(seed,n,form));
  console.log(JSON.stringify({cap:'cap21',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
