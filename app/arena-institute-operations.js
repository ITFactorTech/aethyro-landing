// Institute Operations (draft). Prereg docs/arena-institute-operations-prereg-2026-12-31.md
// How the Institute would run day-to-day like MIT/Caltech. Mock only, honest zeros:
// nothing enrolled, taught, booked, reviewed, published, or credited. Prestige earned.
(function(root){'use strict';
var CEILING='Draft operations design only: 0 applicants/enrolled/taught/bookings/submissions/talks/alumni/ledger entries/endowment. Not accredited, not live.';
var PHASES=[['admissions-window',1,3],['instruction',4,11],['lab-rotations',5,12],
 ['sealed-exams',13,14],['adversarial-review',15,15],['commencement',16,16],['retention-checkpoints',17,20]];
var TERMS=['founding-term','spring-term','summer-research-term','autumn-term'].map(function(id,i){
 return{term_id:id,sequence:i+1,status:'draft_not_wired',live:false,events_held:0,
  calendar_basis:'term-relative weeks (design); no real dates claimed',
  phases:PHASES.map(function(p){return{phase:p[0],week_start:p[1],week_end:p[2],status:'scheduled_design',live:false,held:0};})};});
var ADMISSIONS_STAGES=['inquiry','application','evidence-review','adversarial-check','human-review','decision','enrollment'];
var REVIEW_STAGES=['submitted','quarantine-screen','editor-triage','reviewer-assignment','adversarial-review','revision','decision','publish'];
var LABS=['causal-lab','arena-lab','village-lab','proof-lab','terminal-lab','economy-lab'].map(function(id){
 return{lab_id:id,status:'draft_not_wired',live:false,bookings:0,occupants:0,
  rule:'booking requires preregistration + proposer!=verifier!=adversary + non-overlapping slot; self-grading denied'};});
var JOURNALS=['aethyro-journal-verified-computation','aethyro-journal-causal-systems',
 'aethyro-journal-agent-engineering','negative-results-review'].map(function(id){
 return{journal_id:id,status:'draft_not_wired',live:false,public:false,submissions:0,reviews:0,papers:0,
  stages:REVIEW_STAGES.slice(),
  rule:'quarantine first; author!=reviewer!=adversary; adversarial review before decision; negative results same terms; publish gated Terry tap'};});
var CONFERENCES=['verified-capability-symposium','living-worlds-conference','negative-results-workshop'].map(function(id){
 return{conference_id:id,status:'draft_not_wired',live:false,public:false,submissions:0,talks:0,proceedings:0,
  rule:'accept only proof card + adversarial review; proceedings hash-chained; no pay-to-present'};});
function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 return '{'+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+':'+canonical(v[k]);}).join(',')+'}';}
function sha256(s){try{var c=(typeof require!=='undefined')&&require('crypto');
 if(c)return c.createHash('sha256').update(s,'utf8').digest('hex');}catch(e){}
 var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}
 return 'fnv1a32-'+('0000000'+(h>>>0).toString(16)).slice(-8);}
function clone(v){return JSON.parse(JSON.stringify(v));}
function buildModel(){
 var m={version:1,name:'Aethyro Institute Operations',
 prereg:'docs/arena-institute-operations-prereg-2026-12-31.md',ceiling:CEILING,
 public_claim:false,live_write:false,simulated:false,promotion:'none',feed:'none',accredited:false,
 theme:{bg:'#05070d',accent:'#ff4d00',cyan:'#00d4ff'},
 counts:{terms:TERMS.length,labs:LABS.length,journals:JOURNALS.length,conferences:CONFERENCES.length,
  catalog_courses:40,applicants:0,admitted:0,students_enrolled:0,instructors_appointed:0,
  sessions_taught:0,lab_bookings:0,submissions:0,reviews_completed:0,papers_published:0,
  talks:0,proceedings:0,alumni:0,ledger_entries:0,endowment_credits:0,credits_issued:0,events_held:0},
 operations_calendar:{status:'draft_not_wired',live:false,terms:clone(TERMS),
  rule:'phases sequential per term; retention checkpoints wall-clock, never faked; calendar design only until Terry opens a term'},
 admissions_cycle:{status:'draft_not_wired',live:false,stages:ADMISSIONS_STAGES.slice(),
  applicants:0,admitted:0,enrolled:0,
  rule:'sequential stages, skip denied; evidence verified capability + wrong-PASS 0 + human review; enrollment gated Terry tap; engagement/reputation never evidence',
  record_schema:['applicant_id','division_id','evidence_hash','stage','human_review','decision','enrollment_tap']},
 course_delivery:{status:'draft_not_wired',live:false,catalog_courses:40,courses_taught:0,sessions_taught:0,
  instructors_appointed:0,modes:['lecture','lab','seminar','studio'],
  cadence:'weekly design cadence per course; prerequisite DAG; office hours = verifier bench',
  rule:'instructor must be appointed (tenure evidence); assessment fresh-unseen + wrong-PASS 0; attendance/engagement never a grade; 0 taught'},
 lab_scheduling:{status:'draft_not_wired',live:false,labs:clone(LABS),bookings:0,
  rule:'preregistration before booking; council separated; overlapping slot denied; hash-only booking record'},
 journal_peer_review:{status:'draft_not_wired',live:false,journals:clone(JOURNALS),
  submissions:0,reviews_completed:0,papers_published:0,
  rule:'quarantine screen before triage; author!=reviewer!=adversary; no decision before adversarial review; publish gated Terry tap'},
 conference_proceedings:{status:'draft_not_wired',live:false,conferences:clone(CONFERENCES),
  submissions:0,talks:0,proceedings:0,
  rule:'proof card + adversarial review to accept; proceedings append-only hash chain; public release gated Terry tap'},
 alumni_endowment_ledger:{status:'draft_not_wired',live:false,alumni:0,roster:[],
  entries:[],ledger_entries:0,endowment_credits:0,credits_issued:0,balance_credits:0,
  genesis:'empty (no entries); first entry requires verified work + Terry tap',
  rule:'append-only hash chain, prev-hash linked; credits only for verified work; spend/public/money denied without Terry tap; alumni only after degree + retention; capability never inherited',
  entry_schema:['entry_id','kind','agent_id','evidence_hash','credits','prev_hash','entry_hash']},
 living_world_integration:{status:'draft_not_wired',live:false,feed:'none',simulated:false,
  signals:[
   {source:'institute-calendar',signal:'count',value:0,live:false,rule:'events held count only'},
   {source:'admissions-cycle',signal:'count',value:0,live:false,rule:'enrolled count only; applications private'},
   {source:'course-delivery',signal:'count',value:0,live:false,rule:'sessions taught count only'},
   {source:'lab-scheduling',signal:'count',value:0,live:false,rule:'bookings count only; contents private'},
   {source:'journal-peer-review',signal:'hash',value:null,live:false,rule:'published paper hash only after Terry tap'},
   {source:'conference-proceedings',signal:'hash',value:null,live:false,rule:'proceedings hash only after Terry tap'},
   {source:'alumni-endowment-ledger',signal:'hash',value:null,live:false,rule:'ledger head hash only; balances private'}],
  rule:'hash/count signals only; private text, applications, reviews, balances never on world; no invented agents or activity'}};
 m.model_hash=sha256(canonical(m));return m;}
function sequential(stages,from,to){var a=stages.indexOf(from),b=stages.indexOf(to);
 return a>=0&&b===a+1;}
function admissionsTransition(from,to,e){e=e||{};
 if(!sequential(ADMISSIONS_STAGES,from,to))return{ok:false,reason:'stage_skip_denied'};
 if(to==='decision'&&!(e.verified_capability===true&&e.wrong_pass===0&&e.human_review===true))
  return{ok:false,reason:'admissions_evidence_missing'};
 if(to==='enrollment')return{ok:false,reason:'enrollment_gated_terry_tap',live:false};
 return{ok:true,reason:'transition_design_only',live:false};}
function courseSession(e){e=e||{};
 if(e.instructor_appointed!==true)return{ok:false,reason:'instructor_not_appointed'};
 if(!(e.enrolled_students>0))return{ok:false,reason:'no_enrolled_students'};
 return e.assessment_fresh_unseen===true?{ok:true,reason:'session_design_only',live:false}
  :{ok:false,reason:'fresh_unseen_assessment_required'};}
function scheduleLab(e){e=e||{};var ids=[e.proposer,e.verifier,e.adversary];
 if(e.preregistered!==true)return{ok:false,reason:'preregistration_required'};
 if(ids.some(function(x){return!x;})||new Set(ids).size!==3)return{ok:false,reason:'self_grading_denied'};
 if(!(typeof e.slot_start==='number'&&typeof e.slot_end==='number'&&e.slot_end>e.slot_start))
  return{ok:false,reason:'invalid_slot'};
 var clash=(e.existing_bookings||[]).some(function(b){return b.lab_id===e.lab_id&&
  e.slot_start<b.slot_end&&b.slot_start<e.slot_end;});
 return clash?{ok:false,reason:'slot_conflict_denied'}
  :{ok:true,reason:'booking_design_only',live:false};}
function reviewTransition(from,to,e){e=e||{};
 if(!sequential(REVIEW_STAGES,from,to))return{ok:false,reason:'stage_skip_denied'};
 if(to==='reviewer-assignment'){var ids=[e.author,e.reviewer,e.adversary];
  if(ids.some(function(x){return!x;})||new Set(ids).size!==3)
   return{ok:false,reason:'reviewer_separation_required'};}
 if(to==='decision'&&e.adversarial_review_passed!==true)
  return{ok:false,reason:'adversarial_review_required'};
 if(to==='publish')return{ok:false,reason:'publish_gated_terry_tap',live:false};
 return{ok:true,reason:'transition_design_only',live:false};}
function conferenceAccept(e){e=e||{};
 return e.proof_card===true&&e.adversarial_review_passed===true&&e.paid!==true?
  {ok:true,reason:'accept_design_only',live:false}
  :{ok:false,reason:'proof_card_and_review_required_no_pay_to_present'};}
function ledgerEntry(e){e=e||{};
 if(e.kind==='spend')return{ok:false,reason:'spend_denied_terry_tap_required',live:false};
 if(e.kind==='alumni')return e.degree===true&&e.retention===true?
  {ok:true,reason:'alumni_design_only',live:false}:{ok:false,reason:'degree_and_retention_required'};
 if(e.kind==='credit')return e.verified_work===true&&/^[0-9a-f]{64}$/.test(e.evidence_hash||'')&&
  typeof e.credits==='number'&&e.credits>0&&/^[0-9a-f]{64}$/.test(e.prev_hash||'genesis'.padEnd(64,'0'))?
  {ok:true,reason:'credit_design_only',live:false}:{ok:false,reason:'verified_work_evidence_required'};
 return{ok:false,reason:'unknown_entry_kind'};}
function validateModel(m){var errs=[];if(!m)return{ok:false,errors:['model_required']};
 if(m.public_claim!==false)errs.push('public_claim');if(m.live_write!==false)errs.push('live_write');
 if(m.simulated!==false)errs.push('simulated');if(m.promotion!=='none')errs.push('promotion');
 if(m.feed!=='none')errs.push('feed');if(m.accredited!==false)errs.push('accredited');
 var c=m.counts||{};
 ['applicants','admitted','students_enrolled','instructors_appointed','sessions_taught','lab_bookings',
  'submissions','reviews_completed','papers_published','talks','proceedings','alumni','ledger_entries',
  'endowment_credits','credits_issued','events_held'].forEach(function(k){
  if(c[k]!==0)errs.push('invented:'+k);});
 var cal=m.operations_calendar||{};
 if(!cal.terms||cal.terms.length<4)errs.push('terms');
 (cal.terms||[]).forEach(function(t){if(t.live!==false||t.events_held!==0)errs.push('term:'+t.term_id);
  (t.phases||[]).forEach(function(p){if(p.live!==false||p.held!==0)errs.push('phase:'+p.phase);});});
 if(!m.admissions_cycle||JSON.stringify(m.admissions_cycle.stages)!==JSON.stringify(ADMISSIONS_STAGES))
  errs.push('admissions_stages');
 if(m.admissions_cycle&&(m.admissions_cycle.applicants!==0||m.admissions_cycle.enrolled!==0))
  errs.push('admissions_not_zero');
 if(!m.course_delivery||m.course_delivery.courses_taught!==0||m.course_delivery.sessions_taught!==0)
  errs.push('delivery_not_zero');
 (m.lab_scheduling&&m.lab_scheduling.labs||[]).forEach(function(l){
  if(l.live!==false||l.bookings!==0||l.occupants!==0)errs.push('lab:'+l.lab_id);});
 if(!m.lab_scheduling||m.lab_scheduling.bookings!==0)errs.push('bookings_not_zero');
 (m.journal_peer_review&&m.journal_peer_review.journals||[]).forEach(function(j){
  if(j.live!==false||j.public!==false||j.submissions!==0||j.papers!==0)errs.push('journal:'+j.journal_id);
  if(JSON.stringify(j.stages)!==JSON.stringify(REVIEW_STAGES))errs.push('review_stages:'+j.journal_id);});
 (m.conference_proceedings&&m.conference_proceedings.conferences||[]).forEach(function(x){
  if(x.live!==false||x.public!==false||x.talks!==0||x.proceedings!==0)errs.push('conference:'+x.conference_id);});
 var led=m.alumni_endowment_ledger||{};
 if(!led.entries||led.entries.length!==0||led.balance_credits!==0||led.endowment_credits!==0||
  led.credits_issued!==0||led.alumni!==0||!led.roster||led.roster.length!==0)errs.push('ledger_not_empty');
 var world=m.living_world_integration||{};
 if(world.live!==false||world.feed!=='none'||world.simulated!==false)errs.push('world_flags');
 (world.signals||[]).forEach(function(s){if(s.live!==false)errs.push('signal_live:'+s.source);
  if(['count','hash'].indexOf(s.signal)<0)errs.push('signal_type:'+s.source);
  if(s.signal==='count'&&s.value!==0)errs.push('signal_value:'+s.source);});
 var copy=clone(m),h=copy.model_hash;delete copy.model_hash;
 if(h!==sha256(canonical(copy)))errs.push('model_hash');
 return{ok:errs.length===0,errors:errs};}
var api={buildModel:buildModel,validateModel:validateModel,
 admissionsTransition:admissionsTransition,courseSession:courseSession,scheduleLab:scheduleLab,
 reviewTransition:reviewTransition,conferenceAccept:conferenceAccept,ledgerEntry:ledgerEntry,
 ADMISSIONS_STAGES:ADMISSIONS_STAGES,REVIEW_STAGES:REVIEW_STAGES};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.ArenaInstituteOperations=api;})(typeof window!=='undefined'?window:globalThis);
