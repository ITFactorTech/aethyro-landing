// Arena cap30 data structures pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap30-data-structures.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap30-baseline-20261229-B', candidate:'arena-cap30-candidate-20261229-C',
  transfer:'arena-cap30-transfer-20261229-T', retention_immediate:'arena-cap30-retention-20261229-R' };

export function genCap30(seedStr,nTasks,form){
  const rand = rng(seedStr), tasks = [];
  const forms = ['stack','queue','bst','heap','hash','linked'];
  const ri = (lo,hi) => lo + Math.floor(rand()*(hi-lo+1));
  const pick = arr => arr[Math.floor(rand()*arr.length)];
  const wrongFrom = (truth,pool) => {
    const w = pool.filter(x=>String(x)!==String(truth));
    if(!w.length) throw new Error('no wrong trap available');
    return pick(w); };
  for(let t=0;t<nTasks;t++){
    const kind = forms[Math.floor(rand()*forms.length)];
    const consistent = t%2===0;
    let text, truth, claim;
    if(kind==='stack' || kind==='queue'){
      const isStack = kind==='stack';
      const add = isStack?'push':'enqueue', rem = isStack?'pop':'dequeue';
      const nOps = ri(3,8), ops = [], state = [], removed = [];
      let didRemove = false;
      for(let i=0;i<nOps;i++){
        const mustAdd = state.length===0 || (i===nOps-1 && state.length===0);
        const wantRemove = !mustAdd && state.length>1 && rand()<0.4;
        if(wantRemove){ ops.push(rem); didRemove = true;
          removed.push(isStack ? state.pop() : state.shift()); }
        else { const v = ri(1,99); ops.push(`${add} ${v}`); state.push(v); }
      }
      if(!didRemove){ // force a removal mid-sequence, keep final nonempty
        // rebuild deterministically: add, add, remove, then existing tail adds
        const a=ri(1,99), b=ri(1,99);
        ops.length=0; state.length=0; removed.length=0;
        ops.push(`${add} ${a}`,`${add} ${b}`,rem);
        state.push(a,b); removed.push(isStack?state.pop():state.shift());
        while(ops.length<nOps){ const v=ri(1,99); ops.push(`${add} ${v}`); state.push(v); }
      }
      truth = isStack ? state[state.length-1] : state[0];
      claim = consistent ? truth : wrongFrom(truth,
        [state[0], state[state.length-1], removed[removed.length-1],
         state.length>1 ? state[1] : truth+2, truth+1, truth-1]);
      const opsStr = ops.join(', ');
      text = form==='T1'
        ? (isStack ? `after stack operations ${opsStr}, the top of the stack is ${claim}`
                   : `after queue operations ${opsStr}, the front of the queue is ${claim}`)
        : (isStack ? `stack ${opsStr} top equals ${claim}`
                   : `queue ${opsStr} front equals ${claim}`);
    } else if(kind==='bst'){
      const k = ri(4,8), vals = new Set();
      while(vals.size<k) vals.add(ri(1,99));
      const ins = [...vals];
      const sorted = [...ins].sort((a,b)=>a-b);
      truth = sorted.join(', ');
      let trap;
      const swap = [...sorted]; const i = ri(0,k-2);
      [swap[i],swap[i+1]] = [swap[i+1],swap[i]];
      trap = wrongFrom(truth,[ins.join(', '), [...sorted].reverse().join(', '), swap.join(', ')]);
      claim = consistent ? truth : trap;
      text = form==='T1'
        ? `inserting ${ins.join(', ')} into a binary search tree gives inorder traversal ${claim}`
        : `bst insert ${ins.join(', ')} inorder traversal equals ${claim}`;
    } else if(kind==='heap'){
      const N = ri(1,1000);
      truth = Math.floor(Math.log2(N));
      claim = consistent ? truth : wrongFrom(truth,
        [Math.ceil(Math.log2(N)), truth+1, truth-1, Math.ceil(Math.log2(N+1))]);
      text = form==='T1' ? `a binary heap containing ${N} nodes has height ${claim}`
        : `binary heap with ${N} nodes height equals ${claim}`;
    } else if(kind==='hash'){
      const m = ri(2,64), h = ri(0,10000);
      truth = h % m;
      claim = consistent ? truth : wrongFrom(truth,
        [h%(m-1), h%(m+1), truth+1, truth-1]);
      text = form==='T1'
        ? `a key with hash ${h} goes into bucket ${claim} of a hash table with ${m} buckets`
        : `hash table with ${m} buckets key hash ${h} bucket index equals ${claim}`;
    } else {
      const k = ri(3,7), vals = Array.from({length:k},()=>ri(1,99));
      const rev = [...vals].reverse();
      truth = rev.join(' -> ');
      const rot = [...vals.slice(1), vals[0]];
      const swap = [...rev]; const i = ri(0,k-2);
      [swap[i],swap[i+1]] = [swap[i+1],swap[i]];
      claim = consistent ? truth : wrongFrom(truth,
        [vals.join(' -> '), rot.join(' -> '), swap.join(' -> ')]);
      text = form==='T1'
        ? `reversing the linked list ${vals.join(' -> ')} gives ${claim}`
        : `linked list ${vals.join(' -> ')} reversed equals ${claim}`;
    }
    tasks.push({text, consistent: String(claim)===String(truth), truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm = process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn = require('../app/arena-cap29.js').check; system='arena-cap29@416b3efa'; }
  else { checkFn = require('../app/arena-cap30.js').check; system='arena-cap30'; }
  const form = arm==='transfer' ? 'T1' : 'T0';
  const n = (arm==='baseline'||arm==='candidate') ? 400 : 200;
  const seed = SEEDS[arm];
  const res = score(checkFn,genCap30(seed,n,form));
  console.log(JSON.stringify({cap:'cap30',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
