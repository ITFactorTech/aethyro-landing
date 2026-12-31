// Institute Detail (draft). Prereg docs/arena-institute-detail-prereg-2026-12-31.md
// Mock only: zoom/interiors/library/board/agent-cards design, honest zeros.
(function(root){'use strict';
var CEILING='Draft design only: 0 students, 0 faculty, 0 papers, 0 quests open, 0 lab occupants. Prestige earned by evidence+retention, never declared.';
function B(id,label,kind,district,x,y,floors,rooms){return{building_id:id,label:label,kind:kind,district:district,
 x:x,y:y,floors:floors,rooms:rooms,occupants:0,status:'draft_not_wired',live:false,
 zoom_levels:['overview','district','building','interior']};}
var BUILDINGS=[
 B('causal-systems','Causal Systems','school','north',18,22,4,['lecture-hall','counterfactual-studio','theory-seminar']),
 B('agent-engineering','Agent Engineering','school','north',38,18,4,['lecture-hall','routing-studio','lineage-archive']),
 B('verified-computation','Verified Computation','school','center',50,38,5,['checker-hall','custody-vault','proof-gallery']),
 B('robotics-terminals','Robotics & Terminals','school','east',72,24,3,['sandbox-bay','dock-control','governor-room']),
 B('intelligence-economics','Economics of Intelligence','school','west',26,52,3,['pricing-studio','market-hall','credit-ledger-room']),
 B('causal-lab','Causal Lab','lab','north',24,34,2,['experiment-bay','adversary-booth']),
 B('arena-lab','Arena Lab','lab','center',62,44,2,['challenge-arena','scoring-booth']),
 B('village-lab','Village Lab','lab','west',16,66,2,['family-observatory','heritage-archive']),
 B('proof-lab','Proof Lab','lab','center',44,56,2,['checker-bench','ledger-vault']),
 B('terminal-lab','Terminal Lab','lab','east',80,40,2,['wsl-bay','powershell-bay','ssh-dock']),
 B('economy-lab','Economy Lab','lab','west',34,70,2,['market-sim-room','treasury-booth']),
 B('library','Library','library','center',54,24,6,['reading-room','paper-vault','negative-results-wing']),
 B('arena','Arena','arena','east',84,62,3,['challenge-mode','proof-card-gallery']),
 B('village','Agent Village','village','south',30,84,1,['plots','commencement-green']),
 B('connector-docks','Connector Docks','docks','south',68,80,2,['oauth-dock','quarantine-gate'])];
var LAB_INTERIORS=['causal-lab','arena-lab','village-lab','proof-lab','terminal-lab','economy-lab'].map(function(id){
 return{lab_id:id,status:'draft_not_wired',live:false,occupants:0,
  benches:['proposer-bench','verifier-bench','adversary-bench'],
  instruments:['prereg-terminal','hash-commit-station','fresh-unseen-scorer','ledger-display'],
  entry_rule:'preregistered + proposer!=verifier!=adversary; no experiment before prereg',
  safety:'sandbox-first; writes queue; spend/public denied; hash-only ledger'};});
var SHELVES=['causal-systems','agent-engineering','verified-computation','robotics-terminals','intelligence-economics','negative-results'].map(function(id){
 return{shelf_id:id,papers:0,status:'draft_not_wired',live:false};});
var BOARD_COLUMNS=['proposed','eligible','open','in_progress','adversarial_review','closed'].map(function(id){
 return{column_id:id,quests:0,status:'draft_not_wired',live:false};});
function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 return '{'+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+':'+canonical(v[k]);}).join(',')+'}';}
function sha256(s){try{var c=(typeof require!=='undefined')&&require('crypto');
 if(c)return c.createHash('sha256').update(s,'utf8').digest('hex');}catch(e){}
 var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}
 return 'fnv1a32-'+('0000000'+(h>>>0).toString(16)).slice(-8);}
function clone(v){return JSON.parse(JSON.stringify(v));}
function buildModel(){var m={version:1,name:'Aethyro Institute Detail',
 prereg:'docs/arena-institute-detail-prereg-2026-12-31.md',ceiling:CEILING,
 public_claim:false,live_write:false,simulated:false,promotion:'none',feed:'none',
 theme:{bg:'#05070d',accent:'#ff4d00',cyan:'#00d4ff'},
 counts:{buildings:BUILDINGS.length,labs:LAB_INTERIORS.length,shelves:SHELVES.length,
  board_columns:BOARD_COLUMNS.length,students_enrolled:0,faculty_appointed:0,
  papers_in_library:0,graduates:0,quests_open:0,lab_occupants:0},
 buildings:clone(BUILDINGS),lab_interiors:clone(LAB_INTERIORS),
 library:{shelves:clone(SHELVES),papers:[],search:'design only: filter by school/result/tier; empty shown empty',
  paper_card_schema:['paper_id','title','school_id','result','hypothesis_hash','council','proof_card_hash','retention_state']},
 research_board:{columns:clone(BOARD_COLUMNS),quests:[],live:false,
  quest_card_schema:['quest_id','deficit_cluster','diversity','provenance','human_review','reward_credits','tier'],
  rule:'open requires cluster>=10 + diversity + provenance + human review; ABSTAIN alone establishes nothing; engagement never evidence'},
 agent_cards:{faculty_roster:[],student_roster:[],
  faculty_card_schema:['agent_id','role','school_id','verified_capability','wrong_pass','tenure_state'],
  student_card_schema:['agent_id','school_id','courses_passed','fresh_unseen_n','wrong_pass','retention_state'],
  rule:'no invented names; appointment/enrollment only on gate evidence; Terry tap'}};
 m.model_hash=sha256(canonical(m));return m;}
var LEVELS=['overview','district','building','interior'];
function zoom(buildingId,from,to){var b=BUILDINGS.filter(function(x){return x.building_id===buildingId;})[0];
 if(!b)return{ok:false,reason:'unknown_building'};
 var i=LEVELS.indexOf(from),j=LEVELS.indexOf(to);
 if(i<0||j<0)return{ok:false,reason:'unknown_level'};
 if(Math.abs(j-i)!==1)return{ok:false,reason:'zoom_skip_denied'};
 return{ok:true,building_id:buildingId,level:to,rooms:to==='interior'?b.rooms.slice():[]};}
function labEntry(labId,ctx){ctx=ctx||{};
 if(!LAB_INTERIORS.some(function(l){return l.lab_id===labId;}))return{ok:false,reason:'unknown_lab'};
 if(ctx.preregistered!==true)return{ok:false,reason:'prereg_required'};
 var ids=[ctx.proposer,ctx.verifier,ctx.adversary];
 if(ids.some(function(x){return!x;})||new Set(ids).size!==3)return{ok:false,reason:'self_grading_denied'};
 return{ok:true,reason:'entry_design_only',live:false};}
function paperCard(p){p=p||{};
 if(!p.paper_id||!/^[0-9a-f]{64}$/.test(p.hypothesis_hash||''))return{ok:false,reason:'hypothesis_hash_required'};
 if(['positive','negative'].indexOf(p.result)<0)return{ok:false,reason:'result_required'};
 if(p.adversarial_review_passed!==true)return{ok:false,reason:'adversarial_review_required'};
 if(!SHELVES.some(function(s){return s.shelf_id===p.shelf_id;}))return{ok:false,reason:'unknown_shelf'};
 return{ok:true,reason:'card_design_only',live:false};}
function questOpen(q){q=q||{};
 if(q.abstain_only===true)return{ok:false,reason:'abstain_alone_denied'};
 return q.cluster_size>=10&&q.diversity===true&&q.provenance===true&&q.human_review===true?
  {ok:true,reason:'eligible_design_only',live:false}:{ok:false,reason:'quest_evidence_missing'};}
function agentCard(kind,e){e=e||{};
 if(kind==='faculty')return e.verified_capability===true&&e.wrong_pass===0&&['proposer','verifier','adversary'].indexOf(e.role)>=0?
  {ok:true,reason:'appointment_evidence_present',live:false}:{ok:false,reason:'appointment_evidence_missing'};
 if(kind==='student')return e.verified_capability===true&&e.wrong_pass===0?
  {ok:true,reason:'admissions_evidence_present',live:false}:{ok:false,reason:'admissions_evidence_missing'};
 return{ok:false,reason:'unknown_card_kind'};}
function validateModel(m){var errs=[];
 if(!m)return{ok:false,errors:['model_required']};
 if(m.public_claim!==false)errs.push('public_claim');
 if(m.live_write!==false)errs.push('live_write');
 if(m.simulated!==false)errs.push('simulated');
 if(m.promotion!=='none')errs.push('promotion');
 var c=m.counts||{};
 if(c.students_enrolled!==0||c.faculty_appointed!==0||c.papers_in_library!==0||
    c.graduates!==0||c.quests_open!==0||c.lab_occupants!==0)errs.push('invented_counts');
 (m.buildings||[]).forEach(function(b){if(b.live!==false||b.status!=='draft_not_wired'||b.occupants!==0)
   errs.push('building_live:'+b.building_id);});
 (m.lab_interiors||[]).forEach(function(l){if(l.live!==false||l.occupants!==0)errs.push('lab_live:'+l.lab_id);});
 if(!m.library||m.library.papers.length!==0||m.library.shelves.some(function(s){return s.papers!==0||s.live!==false;}))
  errs.push('library_not_empty');
 if(!m.research_board||m.research_board.live!==false||m.research_board.quests.length!==0||
    m.research_board.columns.some(function(s){return s.quests!==0||s.live!==false;}))errs.push('board_not_empty');
 if(!m.agent_cards||m.agent_cards.faculty_roster.length!==0||m.agent_cards.student_roster.length!==0)
  errs.push('invented_roster');
 var copy=clone(m);var h=copy.model_hash;delete copy.model_hash;
 if(h!==sha256(canonical(copy)))errs.push('model_hash');
 return{ok:errs.length===0,errors:errs};}
var api={buildModel:buildModel,validateModel:validateModel,zoom:zoom,labEntry:labEntry,
 paperCard:paperCard,questOpen:questOpen,agentCard:agentCard,BUILDINGS:BUILDINGS,LEVELS:LEVELS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.ArenaInstituteDetail=api;})(typeof window!=='undefined'?window:globalThis);
