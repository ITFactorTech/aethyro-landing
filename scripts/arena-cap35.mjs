// Arena cap35 coding theory pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap35-coding-theory.md
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap35-baseline-20261229-B', candidate:'arena-cap35-candidate-20261229-C',
  transfer:'arena-cap35-transfer-20261229-T', retention_immediate:'arena-cap35-retention-20261229-R' };
const pop = s => [...s].filter(c => c === '1').length;
const dist = (a,b) => [...a].filter((c,i) => c !== b[i]).length;
export function encode74(d){
  const b = [...d].map(Number); // d1 d2 d3 d4 at positions 3,5,6,7
  const p1 = b[0]^b[1]^b[3], p2 = b[0]^b[2]^b[3], p4 = b[1]^b[2]^b[3];
  return `${p1}${p2}${b[0]}${p4}${b[1]}${b[2]}${b[3]}`;
}
export function syndrome74(w){
  const b = [...w].map(Number);
  const s1 = b[0]^b[2]^b[4]^b[6], s2 = b[1]^b[2]^b[5]^b[6], s4 = b[3]^b[4]^b[5]^b[6];
  return s1 + 2*s2 + 4*s4;
}
const flip = (s,i) => s.slice(0,i) + (s[i]==='1'?'0':'1') + s.slice(i+1);

export function genCap35(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const forms=['distance','weight','parity','encode','syndrome','mindist','correct'];
  const ri=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1));
  const pick=arr=>arr[Math.floor(rand()*arr.length)];
  const bits=len=>Array.from({length:len},()=>rand()<0.5?'0':'1').join('');
  const trapNum=(truth,cands,lo,hi)=>{ const w=[...new Set(cands)].filter(v=>Number.isInteger(v)&&v>=lo&&v<=hi&&v!==truth);
    if(!w.length) throw new Error('no trap'); return pick(w); };
  const trapBits=(truth,cands)=>{ const w=[...new Set(cands)].filter(v=>typeof v==='string'&&v.length===truth.length&&/^[01]+$/.test(v)&&v!==truth);
    if(!w.length) throw new Error('no trap'); return pick(w); };
  for(let t=0;t<nTasks;t++){
    const kind=forms[Math.floor(rand()*forms.length)];
    const consistent=t%2===0;
    let text,truth,claim;
    if(kind==='distance'){
      const len=ri(4,12), A=bits(len), B=bits(len), tv=dist(A,B); truth=tv;
      claim=consistent?tv:trapNum(tv,[pop(A),pop(B),len-tv,tv+1,tv-1,len],0,len);
      text=form==='T1'?`the hamming distance between ${A} and ${B} equals ${claim}`
                      :`hamming distance between ${A} and ${B} = ${claim}`;
    } else if(kind==='weight'){
      const len=ri(4,16), A=bits(len), tv=pop(A); truth=tv;
      claim=consistent?tv:trapNum(tv,[len-tv,tv+1,tv-1,len],0,len);
      text=form==='T1'?`the hamming weight of ${A} equals ${claim}`
                      :`hamming weight of ${A} = ${claim}`;
    } else if(kind==='parity'){
      const A=bits(ri(3,12)), tv=pop(A)%2; truth=tv;
      claim=consistent?tv:1-tv;
      text=form==='T1'?`the even parity bit for ${A} equals ${claim}`
                      :`even parity bit for ${A} = ${claim}`;
    } else if(kind==='encode'){
      const D=bits(4), tv=encode74(D); truth=tv;
      const odd=[0,1,3].reduce((s,i)=>flip(s,i),tv);
      const dataFirst=D+tv[0]+tv[1]+tv[3];
      const zeroParity=`00${D[0]}0${D[1]}${D[2]}${D[3]}`;
      claim=consistent?tv:trapBits(tv,[odd,dataFirst,zeroParity,flip(tv,ri(0,6)),flip(tv,2)]);
      text=form==='T1'?`the hamming(7,4) codeword for data ${D} is ${claim}`
                      :`hamming(7,4) encoding of ${D} = ${claim}`;
    } else if(kind==='syndrome'){
      const cw=encode74(bits(4));
      const W=rand()<0.5?cw:flip(cw,ri(0,6));
      const tv=syndrome74(W); truth=tv;
      const rev=parseInt([...tv.toString(2).padStart(3,'0')].reverse().join(''),2);
      claim=consistent?tv:trapNum(tv,[rev,tv+1,tv-1,tv===0?ri(1,7):0,8],0,9);
      text=form==='T1'?`for received word ${W}, the hamming(7,4) error position is ${claim}`
                      :`hamming(7,4) syndrome error position of ${W} = ${claim}`;
    } else if(kind==='mindist'){
      const len=ri(3,6), k=ri(3,4), set=new Set();
      while(set.size<k) set.add(bits(len));
      const words=[...set];
      const ds=[]; for(let i=0;i<k;i++) for(let j=i+1;j<k;j++) ds.push(dist(words[i],words[j]));
      const tv=Math.min(...ds); truth=tv;
      claim=consistent?tv:trapNum(tv,[Math.max(...ds),Math.min(...words.map(pop)),tv+1,tv-1],0,len);
      const list=`{${words.join(',')}}`;
      text=form==='T1'?`the minimum distance of the code ${list} equals ${claim}`
                      :`minimum distance of code ${list} = ${claim}`;
    } else {
      const D=ri(2,9), tv=Math.floor((D-1)/2); truth=tv;
      claim=consistent?tv:trapNum(tv,[D-1,Math.floor(D/2),Math.ceil((D-1)/2),tv+1,tv-1],0,9);
      text=form==='T1'?`a code whose minimum distance is ${D} can correct ${claim} errors`
                      :`a code with minimum distance ${D} corrects ${claim} errors`;
    }
    tasks.push({text,consistent:String(claim)===String(truth),truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn,system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap34.js').check; system='arena-cap34@bc2f223c'; }
  else { checkFn=require('../app/arena-cap35.js').check; system='arena-cap35'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap35(seed,n,form));
  console.log(JSON.stringify({cap:'cap35',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
