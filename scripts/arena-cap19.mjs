// Arena cap19 number theory pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-compose3-cap19-number-theory.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap19-baseline-20261229-B', candidate:'arena-cap19-candidate-20261229-C',
  transfer:'arena-cap19-transfer-20261229-T', retention_immediate:'arena-cap19-retention-20261229-R' };
const gcd=(a,b)=>b?gcd(b,a%b):a;
const isPrime=n=>{ if(n<2)return false; for(let d=2;d*d<=n;d++) if(n%d===0)return false; return true; };
export function genCap19(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const ops=['gcd','lcm','prime','composite'];
  for(let t=0;t<nTasks;t++){
    const op=ops[Math.floor(rand()*4)], consistent=t%2===0;
    let text, truthDesc;
    if(op==='gcd'||op==='lcm'){
      const a=2+Math.floor(rand()*98), b=2+Math.floor(rand()*98);
      const g=gcd(a,b), l=a*b/g, truth=op==='gcd'?g:l;
      let claim=truth;
      if(!consistent){
        const traps=[op==='gcd'?l:g, truth+1, truth>1?truth-1:truth+2,
          op==='gcd'?(g>1?1:a):l*2];
        claim=traps[Math.floor(rand()*traps.length)];
        if(claim===truth||claim<1) claim=truth+1;
      }
      if((claim===truth)!==consistent) throw new Error('gen mismatch gcd/lcm');
      text=form==='T1'
        ?(op==='gcd'?`the greatest common divisor of ${a} and ${b} equals ${claim}`
                    :`the least common multiple of ${a} and ${b} equals ${claim}`)
        :`${op}(${a}, ${b}) = ${claim}`;
      truthDesc=`${op}=${truth}`;
    } else {
      const n=2+Math.floor(rand()*198), prime=isPrime(n);
      const truthWord=prime?'prime':'composite';
      const claimWord=consistent?op:(op==='prime'?'composite':'prime');
      // consistent tasks must assert the true class: redraw semantics —
      // task asserts `op`; consistent iff assertion matches truth.
      const isCons=(op===truthWord);
      const assertWord=consistent?truthWord:(truthWord==='prime'?'composite':'prime');
      if((assertWord===truthWord)!==consistent) throw new Error('gen mismatch prime');
      text=form==='T1'?`${n} is a ${assertWord} number`:`${n} is ${assertWord}`;
      truthDesc=`${n} ${truthWord}`;
      void claimWord; void isCons;
    }
    tasks.push({text,consistent,truth:truthDesc});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-compose3.js').check; system='arena-compose3@a22c32d0'; }
  else { checkFn=require('../app/arena-cap19.js').check; system='arena-cap19'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap19(seed,n,form));
  console.log(JSON.stringify({cap:'cap19',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
