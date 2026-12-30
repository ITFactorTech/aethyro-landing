// Arena cap29 algorithms complexity pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap29-algorithms-complexity-proof-cards.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap29-baseline-20261229-B', candidate:'arena-cap29-candidate-20261229-C',
  transfer:'arena-cap29-transfer-20261229-T', retention_immediate:'arena-cap29-retention-20261229-R' };
export const CLASSES = ['1','log n','n','n log n','n^2','n^3','2^n'];
export const MASTER_G = ['1','log n','n','n log n','n^2','n^2 log n','n^3'];
// (a,b) with integer log_b(a) in 0..3
export const MASTER_AB = [[1,2],[1,3],[1,4],[2,2],[3,3],[4,4],[4,2],[9,3],[8,2],[27,3],[16,2],[64,4]];
export function masterTruth(a,b,d){
  const logba = Math.round(Math.log(a)/Math.log(b));
  if (d < logba) return logba===0?'1':logba===1?'n':'n^'+logba;
  if (d === logba) return d===0?'log n':d===1?'n log n':'n^'+d+' log n';
  return d===0?'1':d===1?'n':'n^'+d;
}
export const loopTruth = (bound,N) => bound==='i' ? N*(N+1)/2
  : bound==='n' ? N*N : N*(N+1)*(2*N+1)/6;
export const binTruth = N => Math.floor(Math.log2(N))+1;

export function genCap29(seedStr,nTasks,form){
  const rand = rng(seedStr), tasks = [];
  const forms = ['bigo','master','loops','binary','bubble','linrec'];
  const ri = (lo,hi) => lo + Math.floor(rand()*(hi-lo+1));
  const pick = arr => arr[Math.floor(rand()*arr.length)];
  const wrongFrom = (truth,pool) => { const w = pool.filter(x=>String(x)!==String(truth));
    return pick(w); };
  for(let t=0;t<nTasks;t++){
    const kind = forms[Math.floor(rand()*forms.length)];
    const consistent = t%2===0;
    let text, truth, claim;
    if(kind==='bigo'){
      const k = ri(2,4);
      const idx = new Set(); while(idx.size<k) idx.add(ri(0,6));
      const terms = [...idx].map(i=>{
        const c = rand()<0.5 ? '' : String(ri(2,9));
        if(CLASSES[i]==='1') return c ? c : '1';
        return c + CLASSES[i];
      });
      // shuffle term order
      for(let i=terms.length-1;i>0;i--){ const j=Math.floor(rand()*(i+1));
        [terms[i],terms[j]]=[terms[j],terms[i]]; }
      truth = CLASSES[Math.max(...idx)];
      claim = consistent ? truth : wrongFrom(truth,CLASSES);
      const expr = terms.join(' + ');
      text = form==='T1' ? `the time complexity of ${expr} is O(${claim})`
        : `time complexity of ${expr} is O(${claim})`;
    } else if(kind==='master'){
      const [a,b] = pick(MASTER_AB); const d = ri(0,3);
      const f = d===0?'1':d===1?'n':'n^'+d;
      truth = masterTruth(a,b,d);
      claim = consistent ? truth : wrongFrom(truth,MASTER_G);
      text = form==='T1'
        ? `the recurrence T(n) = ${a}T(n/${b}) + ${f} solves to Theta(${claim})`
        : `recurrence T(n) = ${a}T(n/${b}) + ${f} solves to Theta(${claim})`;
    } else if(kind==='loops'){
      const bound = pick(['i','n','i*i']); const N = ri(2,30);
      truth = loopTruth(bound==='i*i'?'i2':bound,N);
      claim = consistent ? truth : wrongFrom(truth,
        [N*N, N*(N-1)/2, N*(N+1)/2, N*N*N, truth+1, truth-1, N]);
      text = form==='T1'
        ? `the nested loops for i in 1..n for j in 1..${bound} run ${claim} iterations at n = ${N}`
        : `nested loops for i in 1..n for j in 1..${bound} iterations at n = ${N} equals ${claim}`;
    } else if(kind==='binary'){
      const N = ri(1,10000); truth = binTruth(N);
      claim = consistent ? truth : wrongFrom(truth,
        [Math.ceil(Math.log2(N)), Math.floor(Math.log2(N)),
         Math.ceil(Math.log2(N+1)), truth+1, truth-1]);
      text = form==='T1'
        ? `binary search on ${N} elements needs at most ${claim} comparisons in the worst case`
        : `worst-case binary search comparisons for n = ${N} equals ${claim}`;
    } else if(kind==='bubble'){
      const N = ri(2,200); truth = N*(N-1)/2;
      claim = consistent ? truth : wrongFrom(truth,
        [N*(N+1)/2, N*N, N-1, truth+1, truth-1]);
      text = form==='T1' ? `bubble sort on ${N} elements makes ${claim} comparisons`
        : `bubble sort comparisons for n = ${N} equals ${claim}`;
    } else {
      const c = ri(1,9), t0 = ri(0,20), N = ri(1,50);
      truth = t0 + c*N;
      claim = consistent ? truth : wrongFrom(truth,
        [t0+c*(N-1), c*N, t0+c*(N+1), truth+c, truth-c]);
      text = form==='T1'
        ? `the recurrence T(n) = T(n-1) + ${c} with T(0) = ${t0} gives T(${N}) equal to ${claim}`
        : `recurrence T(n) = T(n-1) + ${c} with T(0) = ${t0} gives T(${N}) = ${claim}`;
    }
    tasks.push({text, consistent: String(claim)===String(truth), truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm = process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn = require('../app/arena-cap28.js').check; system='arena-cap28@f2e7a8a5'; }
  else { checkFn = require('../app/arena-cap29.js').check; system='arena-cap29'; }
  const form = arm==='transfer' ? 'T1' : 'T0';
  const n = (arm==='baseline'||arm==='candidate') ? 400 : 200;
  const seed = SEEDS[arm];
  const res = score(checkFn,genCap29(seed,n,form));
  console.log(JSON.stringify({cap:'cap29',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
