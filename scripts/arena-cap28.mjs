// Arena cap28 formal languages pilot harness, local draft.
// Prereg: prereg-2026-12-29-arena-cap28-formal-languages-ledger-audit.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import { rng, score } from './arena-cap17.mjs';
const require = createRequire(import.meta.url);
export const SEEDS = { baseline:'arena-cap28-baseline-20261229-B', candidate:'arena-cap28-candidate-20261229-C',
  transfer:'arena-cap28-transfer-20261229-T', retention_immediate:'arena-cap28-retention-20261229-R' };
export const PATTERNS = ['(ab)*','a*b+','(a|b)*abb','a(a|b)*b','(aa|bb)*','b*a'];
const REGEX = { '(ab)*':/^(ab)*$/, 'a*b+':/^a*b+$/, '(a|b)*abb':/^[ab]*abb$/,
  'a(a|b)*b':/^a[ab]*b$/, '(aa|bb)*':/^(aa|bb)*$/, 'b*a':/^b*a$/ };
export const SUBS = ['aa','ab','ba','bb','aba','bab'];
export const anbn = w => { const m = w.match(/^(a+)(b+)$/); return !!m && m[1].length === m[2].length; };
export const isPal = w => w === [...w].reverse().join('');
export const regexMatch = (p,w) => REGEX[p].test(w);
export function dfaAccept(accept, trans, w){
  let s = 'q0';
  for (const ch of w) s = trans[s+'-'+ch];
  return accept.includes(s);
}
export function occurrences(p,w){
  let n = 0;
  for (let i = 0; i + p.length <= w.length; i++) if (w.startsWith(p,i)) n++;
  return n;
}
export function genCap28(seedStr,nTasks,form){
  const rand = rng(seedStr), tasks = [];
  const forms = ['anbn','palindrome','regex','dfa','substring','reverse'];
  const ri = (lo,hi) => lo + Math.floor(rand()*(hi-lo+1));
  const pick = arr => arr[Math.floor(rand()*arr.length)];
  const randStr = (alpha,lo,hi) => { const n = ri(lo,hi); let s='';
    for(let i=0;i<n;i++) s += alpha[Math.floor(rand()*alpha.length)]; return s; };
  const fmtW = w => w === '' ? 'empty' : w;
  for(let t=0;t<nTasks;t++){
    const kind = forms[Math.floor(rand()*forms.length)];
    const consistent = t%2===0;
    const wantYes = (t>>1)%2===0; // alternate construction class, disclosed
    let text, truth;
    if(kind==='anbn'){
      let w;
      if(wantYes){ const n = ri(1,6); w = 'a'.repeat(n)+'b'.repeat(n); }
      else { const cls = ri(0,4);
        if(cls===0){ const n = ri(1,6); let m = ri(1,6); if(m===n) m = n%6+1; w='a'.repeat(n)+'b'.repeat(m); }
        else if(cls===1){ const n = ri(1,5); w='b'.repeat(n)+'a'.repeat(n); }
        else if(cls===2) w='a'.repeat(ri(1,12));
        else if(cls===3) w='b'.repeat(ri(1,12));
        else w='';
      }
      truth = anbn(w) ? 'yes' : 'no';
      const claim = consistent ? truth : (truth==='yes'?'no':'yes');
      text = form==='T1' ? `the string ${fmtW(w)} belongs to the language a^n b^n: ${claim}`
        : `string ${fmtW(w)} is in language a^n b^n = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='palindrome'){
      let w;
      if(wantYes){ const half = randStr('abc',0,5);
        const mid = rand()<0.5 ? pick(['a','b','c']) : '';
        w = half + mid + [...half].reverse().join(''); if(!w) w='a'; }
      else { do { w = randStr('abc',2,11); } while(isPal(w)); }
      truth = isPal(w) ? 'yes' : 'no';
      const claim = consistent ? truth : (truth==='yes'?'no':'yes');
      text = form==='T1' ? `the string ${w} is a palindrome: ${claim}`
        : `string ${w} is a palindrome = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='regex'){
      const p = pick(PATTERNS);
      let w;
      // Rejection-sample construction class; truth recomputed exactly.
      for(let tries=0;;tries++){
        w = randStr('ab',0,10);
        if(regexMatch(p,w) === wantYes || tries>200) break;
      }
      truth = regexMatch(p,w) ? 'yes' : 'no';
      const claim = consistent ? truth : (truth==='yes'?'no':'yes');
      text = form==='T1' ? `the string ${fmtW(w)} matches the regular expression ${p}: ${claim}`
        : `string ${fmtW(w)} matches regular expression ${p} = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='dfa'){
      const accept = pick([['q0'],['q1'],['q0','q1']]);
      const trans = {};
      for(const s of ['q0','q1']) for(const ch of ['a','b'])
        trans[s+'-'+ch] = pick(['q0','q1']);
      let w;
      for(let tries=0;;tries++){
        w = randStr('ab',0,10);
        if(dfaAccept(accept,trans,w) === wantYes || tries>200) break;
      }
      truth = dfaAccept(accept,trans,w) ? 'yes' : 'no';
      const claim = consistent ? truth : (truth==='yes'?'no':'yes');
      const tlist = ['q0-a','q0-b','q1-a','q1-b'].map(k=>`${k}-${trans[k]}`).join(', ');
      const acc = accept.join('+');
      text = form==='T1'
        ? `the dfa with start q0 and accept ${acc} and transitions ${tlist} accepts the string ${fmtW(w)}: ${claim}`
        : `dfa start q0 accept ${acc} transitions ${tlist} accepts string ${fmtW(w)} = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    if(kind==='substring'){
      const p = pick(SUBS);
      const w = randStr('ab',2,12);
      const N = occurrences(p,w);
      truth = String(N);
      let claim = truth;
      if(!consistent){
        let nonOverlap = 0;
        for(let i=0;i+p.length<=w.length;){ if(w.startsWith(p,i)){nonOverlap++;i+=p.length;} else i++; }
        const aCount = [...w].filter(c=>c==='a').length;
        claim = String(pick([nonOverlap,aCount,w.length,N+1,N-1,p.length]));
      }
      if(claim===truth) claim = String(N+2);
      text = form==='T1'
        ? `the number of occurrences of the substring ${p} in the string ${w} equals ${claim}`
        : `number of occurrences of substring ${p} in string ${w} = ${claim}`;
      tasks.push({text,consistent:claim===truth,truth:kind}); continue;
    }
    // reverse
    const w = randStr('abc',1,10);
    const rev = [...w].reverse().join('');
    truth = rev;
    let claim = truth;
    if(!consistent){
      const sorted = [...w].sort().join('');
      const swapped = rev.length>1 ? rev[rev.length-1]+rev.slice(1,-1)+rev[0] : rev;
      const rotated = rev.length>1 ? rev.slice(1)+rev[0] : rev;
      claim = pick([w,sorted,swapped,rotated]);
      if(claim===truth) claim = (rev[0]==='a'?'b':'a') + rev.slice(1);
    }
    text = form==='T1' ? `the reverse of the string ${w} equals ${claim}`
      : `reverse of string ${w} = ${claim}`;
    tasks.push({text,consistent:claim===truth,truth:kind});
  }
  return tasks;
}
if(import.meta.url===`file://${process.argv[1]}`){
  const arm = process.argv[2]||'baseline';
  let checkFn, system;
  if(arm==='baseline'){ checkFn = require('../app/arena-cap27.js').check; system='arena-cap27@b30aa986'; }
  else { checkFn = require('../app/arena-cap28.js').check; system='arena-cap28'; }
  const form = arm==='transfer' ? 'T1' : 'T0';
  const n = (arm==='baseline'||arm==='candidate') ? 400 : 200;
  const seed = SEEDS[arm];
  const res = score(checkFn,genCap28(seed,n,form));
  console.log(JSON.stringify({cap:'cap28',arm,form,n,system,
    seed_hash:crypto.createHash('sha256').update(seed).digest('hex'),...res},null,1));
}
