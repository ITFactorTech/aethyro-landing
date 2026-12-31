// Arena cap32 binary arithmetic pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap32-binary-arithmetic.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap32-baseline-20261229-B', candidate:'arena-cap32-candidate-20261229-C',
  transfer:'arena-cap32-transfer-20261229-T', retention_immediate:'arena-cap32-retention-20261229-R',
  candidate2:'arena-cap32-candidate2-20261229-C2', transfer2:'arena-cap32-transfer2-20261229-T2',
  retention2:'arena-cap32-retention2-20261229-R2' };

const bin = v => v.toString(2);

export function genCap32(seedStr,nTasks,form){
  const rand = rng(seedStr), tasks = [];
  const forms = ['add','sub','mul','divmod','convert','shift'];
  const ri = (lo,hi) => lo + Math.floor(rand()*(hi-lo+1));
  const pick = arr => arr[Math.floor(rand()*arr.length)];
  // pick a verified-wrong trap value from candidates (numeric)
  const trapVal = (truth,cands) => {
    const w = cands.filter(v => Number.isInteger(v) && v >= 0 && v !== truth);
    if(!w.length) throw new Error('no trap candidate');
    return pick(w);
  };
  for(let t=0;t<nTasks;t++){
    const kind = forms[Math.floor(rand()*forms.length)];
    const consistent = t%2===0;
    let text, truth, claim;
    if(kind==='add' || kind==='sub' || kind==='mul'){
      let a, b;
      if(kind==='mul'){ a = ri(0,31); b = ri(0,31); }
      else { a = ri(0,255); b = ri(0,255); }
      if(kind==='sub' && b > a) [a,b] = [b,a];
      const tv = kind==='add' ? a+b : kind==='sub' ? a-b : a*b;
      truth = bin(tv);
      let cv = tv;
      if(!consistent){
        const maxlen = Math.max(bin(a).length, bin(b).length);
        const cands = kind==='add'
          ? [a^b, tv % (2**maxlen), tv+1, tv-1, parseInt(bin(a),10)+parseInt(bin(b),10)]
          : kind==='sub'
          ? [a^b, tv+1, tv-1, a+b]
          : [a+b, a^b, a*Math.max(b-1,0), tv+1, tv-1];
        cv = trapVal(tv,cands);
      }
      claim = bin(cv);
      const op = kind==='add' ? '+' : kind==='sub' ? '-' : '*';
      const word = kind==='add' ? 'plus' : kind==='sub' ? 'minus' : 'times';
      text = form==='T1'
        ? `in binary, ${bin(a)} ${word} ${bin(b)} equals ${claim}`
        : `binary ${bin(a)} ${op} ${bin(b)} = ${claim}`;
    } else if(kind==='divmod'){
      const a = ri(0,255), b = ri(1,31);
      const q = Math.floor(a/b), r = a % b;
      truth = `${bin(q)},${bin(r)}`;
      let cq = q, cr = r;
      if(!consistent){
        const pairs = [[r,q],[q+1,r],[q,r+1],[q,Math.max(r-1,0)],[Math.max(q-1,0),r]]
          .filter(([x,y]) => `${bin(x)},${bin(y)}` !== truth);
        if(!pairs.length) throw new Error('no divmod trap');
        [cq,cr] = pick(pairs);
      }
      claim = `${bin(cq)},${bin(cr)}`;
      text = form==='T1'
        ? `dividing binary ${bin(a)} by ${bin(b)} gives quotient ${bin(cq)} and remainder ${bin(cr)}`
        : `binary ${bin(a)} divided by ${bin(b)} quotient ${bin(cq)} remainder ${bin(cr)}`;
    } else if(kind==='convert'){
      const v = ri(0,255);
      const toDecimal = rand() < 0.5;
      const reversed = parseInt(bin(v).split('').reverse().join(''),2);
      truth = toDecimal ? String(v) : bin(v);
      let cv = v;
      if(!consistent) cv = trapVal(v,[reversed, v+1, v-1, bin(v).length]);
      claim = toDecimal ? String(cv) : bin(cv);
      text = form==='T1'
        ? (toDecimal ? `the binary number ${bin(v)} equals ${claim} in decimal`
                     : `the decimal number ${v} equals ${claim} in binary`)
        : (toDecimal ? `binary ${bin(v)} in decimal equals ${claim}`
                     : `decimal ${v} in binary equals ${claim}`);
    } else {
      const a = ri(1,255), k = ri(1,4), left = rand() < 0.5;
      const tv = left ? a << k : a >> k;
      truth = bin(tv);
      let cv = tv;
      if(!consistent){
        const len = bin(a).length;
        const rotate = (k < len)
          ? (((a << k) | (a >> (len-k))) & ((1<<len)-1)) : -1;
        const cands = left
          ? [a >> k, a << (k+1), rotate, tv+1, tv-1]
          : [a << k, a >> (k+1), tv+1, tv-1];
        cv = trapVal(tv,cands);
      }
      claim = bin(cv);
      const dir = left ? 'left' : 'right';
      text = form==='T1'
        ? `shifting binary ${bin(a)} ${dir} by ${k} gives ${claim}`
        : `binary ${bin(a)} shifted ${dir} by ${k} equals ${claim}`;
    }
    tasks.push({text, consistent: String(claim)===String(truth), truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm = process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn = require('../app/arena-cap31.js').check; system='arena-cap31@93c4b083'; }
  else { checkFn = require('../app/arena-cap32.js').check; system='arena-cap32'; }
  const form = (arm==='transfer'||arm==='transfer2') ? 'T1' : 'T0';
  const n = (arm==='baseline'||arm==='candidate'||arm==='candidate2') ? 400 : 200;
  const seed = SEEDS[arm];
  const res = score(checkFn,genCap32(seed,n,form));
  console.log(JSON.stringify({cap:'cap32',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
