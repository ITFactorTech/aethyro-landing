// Institute Divisions (draft). Prereg docs/arena-institute-divisions-prereg-2026-12-31.md
// MIT/Caltech-like divisions design. Mock only, honest zeros, prestige earned never declared.
(function(root){'use strict';
var CEILING='Draft design only: 0 students/faculty/deans/chairs/alumni/papers/exams/endowment. Not accredited. Prestige earned by evidence+retention.';
function D(id,label,depts){return{division_id:id,label:label,status:'draft_not_wired',live:false,
 dean:{role:'dean',holder:null,vacant:true,schema:['agent_id','division_id','tenure_evidence','retention_30d','adversarial_review','terry_tap']},
 departments:depts.map(function(x){return{department_id:x[0],label:x[1],status:'draft_not_wired',live:false,
  chair:{role:'chair',holder:null,vacant:true,schema:['agent_id','department_id','verified_capability','wrong_pass','tenure_state','terry_tap']},
  faculty:0,students:0,courses:x[2]};})};}
var DIVISIONS=[
 D('engineering','Engineering',[['agent-engineering','Agent Engineering',4],['robotics-terminals','Robotics & Terminals',3],['systems-infrastructure','Systems Infrastructure',3]]),
 D('science','Science',[['causal-systems','Causal Systems',4],['verified-computation','Verified Computation',4],['data-biosphere','Data Biosphere',2]]),
 D('computing','Computing & AI',[['capability-acquisition','Capability Acquisition',3],['memory-knowledge','Memory & Knowledge',2],['human-agent-systems','Human-Agent Systems',2]]),
 D('management-economics','Management & Economics',[['intelligence-economics','Economics of Intelligence',3],['verified-markets','Verified Markets',2],['governance-policy','Governance & Policy',2]]),
 D('humanities-arts','Humanities, Arts & Social Sciences',[['science-communication','Science Communication',2],['ethics-society','Ethics & Society',2],['design-worlds','Design of Living Worlds',2]])];
var JOURNALS=['aethyro-journal-verified-computation','aethyro-journal-causal-systems','aethyro-journal-agent-engineering','negative-results-review'].map(function(id){
 return{journal_id:id,papers:0,status:'draft_not_wired',live:false,public:false,
  rule:'hypothesis hash + prereg + adversarial review; negative results same terms; engagement never evidence'};});
var CONFERENCES=['verified-capability-symposium','living-worlds-conference','negative-results-workshop'].map(function(id){
 return{conference_id:id,talks:0,attendees:0,status:'draft_not_wired',live:false,public:false,
  rule:'accepted only with proof card + adversarial review; no pay-to-present'};});
function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 return '{'+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+':'+canonical(v[k]);}).join(',')+'}';}
function sha256(s){try{var c=(typeof require!=='undefined')&&require('crypto');
 if(c)return c.createHash('sha256').update(s,'utf8').digest('hex');}catch(e){}
 var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}
 return 'fnv1a32-'+('0000000'+(h>>>0).toString(16)).slice(-8);}
function clone(v){return JSON.parse(JSON.stringify(v));}
function buildModel(){var depts=DIVISIONS.reduce(function(a,d){return a+d.departments.length;},0);
 var courses=DIVISIONS.reduce(function(a,d){return a+d.departments.reduce(function(b,x){return b+x.courses;},0);},0);
 var m={version:1,name:'Aethyro Institute Divisions',
 prereg:'docs/arena-institute-divisions-prereg-2026-12-31.md',ceiling:CEILING,
 public_claim:false,live_write:false,simulated:false,promotion:'none',feed:'none',accredited:false,
 theme:{bg:'#05070d',accent:'#ff4d00',cyan:'#00d4ff'},
 counts:{divisions:DIVISIONS.length,departments:depts,catalog_courses:courses,journals:JOURNALS.length,
  conferences:CONFERENCES.length,students_enrolled:0,faculty_appointed:0,deans_appointed:0,chairs_appointed:0,
  alumni:0,papers_published:0,exams_taken:0,degrees_conferred:0,endowment_credits:0,credits_issued:0},
 divisions:clone(DIVISIONS),
 admissions_registrar:{status:'draft_not_wired',live:false,applications:0,admitted:0,records:[],
  admissions_rule:'verified capability + wrong-PASS 0 + human review + Terry tap; engagement/reputation never evidence',
  registrar_rule:'hash-only records; private text never on ledger/world; transcript = proof cards + retention state',
  record_schema:['agent_id','division_id','admissions_evidence_hash','courses','exams','degree_state','retention_state']},
 curriculum_catalog:{status:'draft_not_wired',live:false,courses:courses,
  rule:'prerequisite DAG acyclic; assessment fresh-unseen + wrong-PASS 0; catalog counts are design slots, 0 taught'},
 exams:{status:'draft_not_wired',live:false,taken:0,passed:0,
  rule:'sealed custody, fresh unseen n>=200, proposer!=grader!=adversary, wrong-PASS 0, abstention disclosed',
  schema:['exam_id','department_id','custody_commitment','fresh_unseen_n','wrong_pass','grader_council']},
 labs_library:{labs:6,library_shelves:6,papers:0,status:'draft_not_wired',live:false,
  rule:'prereg before experiment; library hash-chained; negative-results wing equal standing'},
 journals:clone(JOURNALS),conferences:clone(CONFERENCES),
 alumni:{status:'draft_not_wired',live:false,members:0,roster:[],
  rule:'alumni only after degree + retention; heritage/lineage recorded, capability never inherited'},
 economy:{status:'draft_not_wired',live:false,endowment_credits:0,credits_issued:0,tuition_credits:0,
  rule:'credits only for verified work; spend/public/money denied without Terry tap; $0 default; no pay-for-prestige'},
 governance:{status:'draft_not_wired',live:false,
  charter:['proposer!=verifier!=adversary','preregister before experiment','publish negative results',
   'engagement never evidence','hash-only public ledger, private text private','human governor approves gated acts',
   'no tier laundering pilot->promotion','retention required for tenure/degree'],
  bodies:['board-of-trustees (vacant)','faculty-senate (vacant)','student-council (vacant)','adversarial-review-board (vacant)']},
 accreditation:{status:'not_accredited',live:false,claimed:false,
  gates:['external independent review','retention evidence across seasons','audited ledger + custody',
   'faculty tenure evidence','published positive+negative results','human governor + Terry tap'],
  rule:'accreditation never self-declared; design gates only until external review passes'}};
 m.model_hash=sha256(canonical(m));return m;}
function admissions(e){e=e||{};return e.verified_capability===true&&e.wrong_pass===0&&e.human_review===true?
 {ok:true,reason:'admissions_evidence_present',live:false}:{ok:false,reason:'admissions_evidence_missing'};}
function exam(e){e=e||{};var ids=[e.proposer,e.grader,e.adversary];
 if(ids.some(function(x){return!x;})||new Set(ids).size!==3)return{ok:false,reason:'self_grading_denied'};
 if(e.sealed_custody!==true)return{ok:false,reason:'sealed_custody_required'};
 return e.fresh_unseen_n>=200&&e.wrong_pass===0?{ok:true,reason:'exam_pass_design_only',live:false}
  :{ok:false,reason:'exam_evidence_missing'};}
function appoint(kind,e){e=e||{};
 if(kind==='dean'||kind==='chair')return e.tenure_evidence===true&&e.retention_30d===true&&e.adversarial_review===true?
  {ok:true,reason:'appointment_evidence_present',live:false}:{ok:false,reason:'appointment_evidence_missing'};
 return{ok:false,reason:'unknown_role'};}
function publish(e){e=e||{};return /^[0-9a-f]{64}$/.test(e.hypothesis_hash||'')&&e.preregistered===true&&
 e.adversarial_review_passed===true&&['positive','negative'].indexOf(e.result)>=0?
 {ok:true,reason:'publishable_design_only',live:false}:{ok:false,reason:'publication_evidence_missing'};}
function spend(e){e=e||{};return{ok:false,reason:'spend_denied_terry_tap_required',live:false};}
function validateModel(m){var errs=[];if(!m)return{ok:false,errors:['model_required']};
 if(m.public_claim!==false)errs.push('public_claim');if(m.live_write!==false)errs.push('live_write');
 if(m.simulated!==false)errs.push('simulated');if(m.promotion!=='none')errs.push('promotion');
 if(m.accredited!==false||!m.accreditation||m.accreditation.claimed!==false)errs.push('accreditation_claimed');
 var c=m.counts||{};
 ['students_enrolled','faculty_appointed','deans_appointed','chairs_appointed','alumni','papers_published',
  'exams_taken','degrees_conferred','endowment_credits','credits_issued'].forEach(function(k){
  if(c[k]!==0)errs.push('invented:'+k);});
 (m.divisions||[]).forEach(function(d){if(d.live!==false||!d.dean.vacant||d.dean.holder!==null)errs.push('dean:'+d.division_id);
  d.departments.forEach(function(x){if(x.live!==false||!x.chair.vacant||x.faculty!==0||x.students!==0)
   errs.push('dept:'+x.department_id);});});
 if(!m.admissions_registrar||m.admissions_registrar.records.length!==0)errs.push('registrar_not_empty');
 if(!m.alumni||m.alumni.roster.length!==0||m.alumni.members!==0)errs.push('alumni_not_empty');
 if(!m.economy||m.economy.endowment_credits!==0||m.economy.credits_issued!==0)errs.push('economy_not_zero');
 (m.journals||[]).concat(m.conferences||[]).forEach(function(j){
  if(j.live!==false||j.public!==false)errs.push('public:'+(j.journal_id||j.conference_id));});
 var copy=clone(m),h=copy.model_hash;delete copy.model_hash;
 if(h!==sha256(canonical(copy)))errs.push('model_hash');
 return{ok:errs.length===0,errors:errs};}
var api={buildModel:buildModel,validateModel:validateModel,admissions:admissions,exam:exam,
 appoint:appoint,publish:publish,spend:spend,DIVISIONS:DIVISIONS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.ArenaInstituteDivisions=api;})(typeof window!=='undefined'?window:globalThis);
