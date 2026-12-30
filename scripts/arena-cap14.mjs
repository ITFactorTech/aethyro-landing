// Arena cap14 (trigonometry exact) pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap14-trigonometry-build-a-quest-design.md Arm B.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const ledger = require('../app/arena-ledger.js');
export const SEEDS = { baseline:'arena-cap14-baseline-20261229-B', candidate:'arena-cap14-candidate-20261229-C',
  transfer:'arena-cap14-transfer-20261229-T', retention_immediate:'arena-cap14-retention-20261229-R', dev:'arena-cap14-dev-20261229-D' };
export const TCAP = [
  { name:'fully_completed', kind:'floor', threshold:0.90 },
  { name:'correct_pass', kind:'floor', threshold:0.90 },
  { name:'completion', kind:'floor', threshold:0.95 },
  { name:'wrong_pass', kind:'ceiling', threshold:0.01 },
  { name:'abstention', kind:'ceiling', threshold:0.05 },
  { name:'coverage', kind:'floor', threshold:0.95 },
];
export const ANGLES = [0,30,45,60,90,180,270,360];
export const TABLE = {
  sin:['0','1/2','sqrt(2)/2','sqrt(3)/2','1','0','-1','0'],
  cos:['1','sqrt(3)/2','sqrt(2)/2','1/2','0','-1','0','1'],
  tan:['0','sqrt(3)/3','1','sqrt(3)','undefined','0','undefined','0'],
};
export const CANON = new Set(['0','1','-1','1/2','-1/2','sqrt(2)/2','-sqrt(2)/2',
  'sqrt(3)/2','-sqrt(3)/2','sqrt(3)','-sqrt(3)','sqrt(3)/3','-sqrt(3)/3','undefined']);
function rng(seedStr){ let h=crypto.createHash('sha256').update(seedStr).digest(), i=0;
  return ()=>{ if(i>=h.length-4){h=crypto.createHash('sha256').update(h).digest();i=0;}
    const v=h.readUInt32BE(i); i+=4; return v/4294967296; }; }
const WORD = { sin:'sine', cos:'cosine', tan:'tangent' };
function signFlip(t){ if(t==='0'||t==='undefined') return t;
  return t.startsWith('-') ? t.slice(1) : '-'+t; }
function sqrtSwap(t){ return t.replace('sqrt(2)','sqrt(X)').replace('sqrt(3)','sqrt(2)').replace('sqrt(X)','sqrt(3)'); }
export function genCap14(seedStr,nTasks,form){
  const rand=rng(seedStr), tasks=[];
  const fns=['sin','cos','tan'];
  for(let k=0;k<nTasks;k++){
    const fn=fns[Math.floor(rand()*3)];
    const ai=Math.floor(rand()*ANGLES.length);
    const angle=ANGLES[ai];
    const truth=TABLE[fn][ai];
    let claim=truth;
    const consistent=k%2===0;
    if(!consistent){
      const cofn = fn==='sin'?'cos':fn==='cos'?'sin':'tan';
      const compIdx = ANGLES.indexOf(90-angle);
      const traps=[
        ()=>TABLE[cofn][ai],
        ()=>compIdx>=0?TABLE[fn][compIdx]:signFlip(truth),
        ()=>signFlip(truth),
        ()=>truth==='sqrt(3)/3'?'sqrt(3)':truth==='sqrt(3)'?'sqrt(3)/3':truth==='1/2'?'1':truth,
        ()=>sqrtSwap(truth),
        ()=>truth==='undefined'?'0':truth==='0'?'undefined':signFlip(truth),
        ()=>TABLE[fn][(ai+1)%ANGLES.length],
        ()=>TABLE[fn][(ai+ANGLES.length-1)%ANGLES.length],
      ];
      claim=traps[Math.floor(rand()*traps.length)]();
      if(claim===truth||!CANON.has(claim)) claim = truth==='0' ? '1' : '0';
      if(claim===truth||!CANON.has(claim)) throw new Error('generator emitted consistent/non-canonical trap');
    }
    const text = form==='T1'
      ? `the ${WORD[fn]} of ${angle} degrees equals ${claim}`
      : `${fn}(${angle} degrees) = ${claim}`;
    tasks.push({text, consistent:claim===truth, truth});
  }
  return tasks;
}
export function score(checkFn,tasks){
  const c={n:tasks.length,fully_completed:0,correct_pass:0,completed:0,wrong_pass:0,abstained:0};
  for(const t of tasks){ const v=checkFn(t.text).verdict;
    const correct=(t.consistent&&v==='ANSWER')||(!t.consistent&&v==='REJECT');
    if(v==='ABSTAIN')c.abstained++; else c.completed++;
    if(correct){c.fully_completed++;c.correct_pass++;}
    if(!t.consistent&&v==='ANSWER')c.wrong_pass++; }
  const mets=ledger.metrics(c);
  return {counts:c,metrics:mets,determination:ledger.determine(TCAP,mets)};
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm=process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn=require('../app/arena-cap13.js').check; system='arena-cap13@693225f8'; }
  else { checkFn=require('../app/arena-cap14.js').check; system='arena-cap14'; }
  const form=arm==='transfer'?'T1':'T0';
  const n=(arm==='baseline'||arm==='candidate')?400:200;
  const seed=SEEDS[arm];
  const res=score(checkFn,genCap14(seed,n,form));
  console.log(JSON.stringify({cap:'cap14',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
