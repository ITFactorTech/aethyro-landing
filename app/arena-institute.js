// Aethyro Institute (local draft). Prereg docs/arena-institute-prereg-2026-12-30.md
// Mock only: no enrollment, faculty, papers, public, live, keys.
(function(root){'use strict';
var CEILING='Draft design only: no students enrolled, no faculty appointed, no papers published, no public claim. Prestige is earned by verified evidence and retention, never declared.';
var SCHOOLS=[
 {school_id:'causal-systems',label:'Causal Systems',focus:'causal inference, counterfactuals, world models'},
 {school_id:'agent-engineering',label:'Agent Engineering',focus:'multi-agent systems, routing, families/lineage'},
 {school_id:'verified-computation',label:'Verified Computation',focus:'checkers, custody, proof cards, ledgers'},
 {school_id:'robotics-terminals',label:'Robotics & Terminals',focus:'sandboxed devices, WSL/PowerShell/SSH docks'},
 {school_id:'intelligence-economics',label:'Economics of Intelligence',focus:'proof-tier pricing, credits, marketplaces'}];
var FACULTY_ROLES=[
 {role:'proposer',duty:'proposes hypotheses, candidates, papers',may_grade_own_work:false},
 {role:'verifier',duty:'deterministic checking, fresh unseen retest',may_grade_own_work:false},
 {role:'adversary',duty:'tries to break claims before publication',may_grade_own_work:false}];
var SURFACES=['papers','newsletter','tech-news','blog','forum','research-board'].map(function(id){
 return {surface_id:id,status:'draft_not_wired',live:false,public:false,
  moderation:'quarantine screening; engagement never evidence; publish Terry tap'};});
var STAGES=['intake_quarantine','hypothesis_committed','preregistered','experiment','adversarial_review','published'];
function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 return '{'+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+':'+canonical(v[k]);}).join(',')+'}';}
function sha256(s){try{var c=(typeof require!=='undefined')&&require('crypto');
 if(c)return c.createHash('sha256').update(s,'utf8').digest('hex');}catch(e){}
 var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}
 return 'fnv1a32-'+('0000000'+(h>>>0).toString(16)).slice(-8);}
function clone(v){return JSON.parse(JSON.stringify(v));}
function buildModel(){var m={version:1,name:'Aethyro Institute',
 prereg:'docs/arena-institute-prereg-2026-12-30.md',ceiling:CEILING,
 public_claim:false,live_write:false,simulated:false,promotion:'none',feed:'none',
 counts:{schools:SCHOOLS.length,faculty_roles:FACULTY_ROLES.length,surfaces:SURFACES.length,
  students_enrolled:0,faculty_appointed:0,papers_published:0},
 schools:clone(SCHOOLS),faculty_roles:clone(FACULTY_ROLES),surfaces:clone(SURFACES),
 research_stages:STAGES.slice(),
 gates:{admissions:'verified capability + wrong_pass=0',
  graduation:'fresh unseen n>=200 + wrong_pass=0 + retention passed',
  tenure:'graduation + 30d retention + adversarial review passed'}};
 m.model_hash=sha256(canonical(m));return m;}
function validateCouncil(c){if(!c)return{ok:false,reason:'council_required'};
 var ids=[c.proposer,c.verifier,c.adversary];
 if(ids.some(function(x){return !x||typeof x!=='string';}))return{ok:false,reason:'role_unfilled'};
 if(new Set(ids).size!==3)return{ok:false,reason:'self_grading_denied'};
 return{ok:true,reason:'separated_custody'};}
function checkGate(gate,e){e=e||{};
 if(gate==='admissions')return e.verified_capability===true&&e.wrong_pass===0?
  {ok:true}:{ok:false,reason:'admissions_evidence_missing'};
 if(gate==='graduation')return e.fresh_unseen_n>=200&&e.wrong_pass===0&&e.retention_passed===true?
  {ok:true}:{ok:false,reason:'graduation_evidence_missing'};
 if(gate==='tenure')return e.graduated===true&&e.retention_30d_passed===true&&e.adversarial_review_passed===true?
  {ok:true}:{ok:false,reason:'tenure_evidence_missing'};
 return{ok:false,reason:'unknown_gate'};}
function transition(from,to,ctx){ctx=ctx||{};
 var i=STAGES.indexOf(from),j=STAGES.indexOf(to);
 if(i<0||j<0)return{ok:false,reason:'unknown_stage'};
 if(j!==i+1)return{ok:false,reason:'stage_skip_denied'};
 if(to==='hypothesis_committed'&&!/^[0-9a-f]{64}$/.test(ctx.hypothesis_hash||''))
  return{ok:false,reason:'hypothesis_hash_required'};
 if(to==='experiment'&&ctx.preregistered!==true)return{ok:false,reason:'prereg_required'};
 if(to==='published'){if(ctx.adversarial_review_passed!==true)
   return{ok:false,reason:'adversarial_review_required'};
  if(['positive','negative'].indexOf(ctx.result)<0)return{ok:false,reason:'result_required'};
  return{ok:true,reason:ctx.result+'_result_publishable'};}
 return{ok:true,reason:'advance'};}
function validateModel(m){var errs=[];
 if(!m||typeof m!=='object')return{ok:false,errors:['model_required']};
 if(m.public_claim!==false)errs.push('public_claim');
 if(m.live_write!==false)errs.push('live_write');
 if(m.simulated!==false)errs.push('simulated');
 if(m.promotion!=='none')errs.push('promotion');
 if(!m.counts||m.counts.students_enrolled!==0||m.counts.faculty_appointed!==0||
    m.counts.papers_published!==0)errs.push('invented_counts');
 (m.surfaces||[]).forEach(function(s){if(s.live!==false||s.public!==false||
   s.status!=='draft_not_wired')errs.push('surface_live:'+s.surface_id);});
 (m.faculty_roles||[]).forEach(function(r){if(r.may_grade_own_work!==false)
   errs.push('self_grading:'+r.role);});
 var copy=clone(m);var h=copy.model_hash;delete copy.model_hash;
 if(h!==sha256(canonical(copy)))errs.push('model_hash');
 return{ok:errs.length===0,errors:errs};}
var api={buildModel:buildModel,validateModel:validateModel,validateCouncil:validateCouncil,
 checkGate:checkGate,transition:transition,SCHOOLS:SCHOOLS,SURFACES:SURFACES,STAGES:STAGES};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.ArenaInstitute=api;})(typeof window!=='undefined'?window:globalThis);
