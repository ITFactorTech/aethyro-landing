import {createRequire} from 'module';import {pathToFileURL} from 'url';
import {rng,score,TCAP} from './arena-cap17.mjs';import {genPromo6} from './arena-promo6.mjs';
const require=createRequire(import.meta.url);
const custody=require('../app/arena-custody.js'),promo6=require('../app/arena-promo6.js'),ult=require('../app/arena-promo-ultimate.js');
export const CAPABILITY_ID='arena.promo_ultimate.elites_real_schema';
export const CONTEXTS={scoring:CAPABILITY_ID+':scoring-v1','retention-24h':CAPABILITY_ID+':retention-24h-v1','retention-7d':CAPABILITY_ID+':retention-7d-v1','retention-30d':CAPABILITY_ID+':retention-30d-v1'};
const pad=(n,w)=>String(n).padStart(w,'0');
function realClaims(rand,faulty){ // faulty: index or -1
 const cik=pad(100000000+Math.floor(rand()*899999999),10);
 const prior=100+Math.floor(rand()*900),growth=Math.floor(rand()*41)-10;
 const cur=Math.round(prior*(1+growth/100));
 let sec=`SEC cik=${cik} accession=${cik}-${pad(20+Math.floor(rand()*7),2)}-${pad(Math.floor(rand()*999999),6)} revenue_prior=${prior} revenue_current=${cur} growth_pct=${((cur-prior)/prior*100).toFixed(1)}`;
 const posted=new Date(Date.UTC(2026,Math.floor(rand()*12),1+Math.floor(rand()*27)));
 const win=14+Math.floor(rand()*60),dead=new Date(posted.getTime()+win*86400000);
 const iso=d=>d.toISOString().slice(0,10);
 let sam=`SAM notice=N${pad(Math.floor(rand()*1e9),9)} naics=${100000+Math.floor(rand()*899999)} set_aside=${['SBA','8A','WOSB','EDWOSB','SDVOSBC','NONE'][Math.floor(rand()*6)]} posted=${iso(posted)} deadline=${iso(dead)} window_days=${win}`;
 const yy=20+Math.floor(rand()*7),mm=1+Math.floor(rand()*12);
 let arxiv=`ARXIV id=${yy}${pad(mm,2)}.${pad(10000+Math.floor(rand()*89999),5)} category=${['cs.AI','cs.LG','cs.CL','math.CO','stat.ML'][Math.floor(rand()*5)]} version=v${1+Math.floor(rand()*4)} published=2026-01-05 updated=2026-02-05`;
 const oa=['gold','green','hybrid','bronze','closed'][Math.floor(rand()*5)];
 let openalex=`OPENALEX id=W${1000000000+Math.floor(rand()*899999999)} year=${2015+Math.floor(rand()*12)} cited_by=${Math.floor(rand()*5000)} oa_status=${oa} is_oa=${oa!=='closed'}`;
 const arr=[sec,sam,arxiv,openalex];
 if(faulty===0)arr[0]=sec.replace(/growth_pct=[-\d.]+/,'growth_pct='+(growth+25)+'.0');
 if(faulty===1)arr[1]=sam.replace(/window_days=\d+/,'window_days='+(win+9));
 if(faulty===2)arr[2]=arxiv.replace('updated=2026-02-05','updated=2025-12-05');
 if(faulty===3)arr[3]=openalex.replace(/is_oa=(true|false)/,'is_oa='+(oa==='closed'));
 return arr;}
export function genUltimate(seedStr,n,form){
 const rand=rng(seedStr),tasks=[];
 const bundlesCons=genPromo6(seedStr+':bundle-pool',n*2,form);
 let ci=0,ii=0;
 const nextBundle=want=>{for(let k=0;k<bundlesCons.length;k++){const b=bundlesCons[(want?ci:ii)+k];
   if(b&&b.consistent===want){if(want)ci+=k+1;else ii+=k+1;return b;}}throw new Error('bundle pool exhausted');};
 for(let t=0;t<n;t++){const consistent=t%2===0;let faulty=-1,bundleWant=true;
  if(!consistent){const plan=Math.floor(rand()*3);
   if(plan!==1)faulty=Math.floor(rand()*4);
   if(plan!==0)bundleWant=false;}
  const claims=realClaims(rand,faulty),bundle=nextBundle(bundleWant);
  const isCons=faulty===-1&&bundle.consistent;
  if(isCons!==consistent)throw new Error('consistency mismatch '+t);
  tasks.push({text:`ULTIMATE[${claims.join('; ')}] AND ${bundle.text}`,consistent,
   truth:`real_fault=${faulty} bundle=${bundle.truth}`});}
 return tasks;}
export const SCORING_ARMS=[
 {arm:'baseline',system:'arena-promo6',check:()=>promo6.check,n:400,form:'T0'},
 {arm:'candidate',system:'arena-promo-ultimate',check:()=>ult.check,n:400,form:'T0'},
 {arm:'transfer',system:'arena-promo-ultimate',check:()=>ult.check,n:200,form:'T1'},
 {arm:'retention_immediate',system:'arena-promo-ultimate',check:()=>ult.check,n:200,form:'T0'}];
export function runScoring(seed){const arms={};
 for(const a of SCORING_ARMS){const tasks=genUltimate(seed+':'+a.arm,a.n,a.form);
  const res=score(a.check(),tasks);
  arms[a.arm]={system:a.system,form:a.form,n:a.n,set_hash:custody.hashTaskSet(tasks),counts:res.counts,determination:res.determination};}
 return{capability_id:CAPABILITY_ID,session:'scoring',tcap:TCAP,arms};}
export function runRetention(seed,cp){const tasks=genUltimate(seed+':'+cp,200,'T0');
 const res=score(ult.check,tasks);
 return{capability_id:CAPABILITY_ID,session:cp,tcap:TCAP,arms:{[cp]:{system:'arena-promo-ultimate',form:'T0',n:200,set_hash:custody.hashTaskSet(tasks),counts:res.counts,determination:res.determination}}};}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const session=process.argv[2],commitment=process.argv[3];
 const seed=process.env.ARENA_PROMO_ULTIMATE_SEED,context=CONTEXTS[session];
 if(!context||!commitment||!seed){console.error('usage: ARENA_PROMO_ULTIMATE_SEED=... arena-promo-ultimate.mjs <scoring|retention-24h|retention-7d|retention-30d> <commitment>');process.exit(1);}
 if(!custody.verifyReveal(commitment,seed,context)){console.error('REJECTED: seed does not match commitment for '+context);process.exit(1);}
 const out=session==='scoring'?runScoring(seed):runRetention(seed,session);
 out.context=context;out.seed_commitment=commitment;out.reveal_verified=true;
 console.log(JSON.stringify(out,null,1));}
