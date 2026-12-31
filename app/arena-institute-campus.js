// Institute Campus extension (draft). Prereg docs/arena-institute-campus-prereg-2026-12-30.md
(function(root){'use strict';
var CEILING='Draft design only: 0 enrolled, 0 faculty, 0 papers in library, 0 graduates. Prestige earned by evidence+retention, never declared.';
function C(id,school,title,level,prereqs,lab){return{course_id:id,school_id:school,title:title,level:level,prereqs:prereqs,lab_id:lab,assessment:'fresh unseen + wrong_pass=0; engagement never evidence'};}
var COURSES=[
 C('CS101','causal-systems','Causal Inference Foundations',100,[],'causal-lab'),
 C('CS201','causal-systems','Counterfactuals & World Models',200,['CS101'],'causal-lab'),
 C('CS301','causal-systems','Theory Solving Seminar',300,['CS201','VC201'],'causal-lab'),
 C('AE101','agent-engineering','Multi-Agent Systems',100,[],'arena-lab'),
 C('AE201','agent-engineering','Routing & Registries',200,['AE101','VC101'],'arena-lab'),
 C('AE301','agent-engineering','Families, Lineage & Breeding',300,['AE201'],'village-lab'),
 C('VC101','verified-computation','Checkers & Abstention',100,[],'proof-lab'),
 C('VC201','verified-computation','Custody, Proof Cards & Ledgers',200,['VC101'],'proof-lab'),
 C('VC301','verified-computation','Adversarial Verification',300,['VC201'],'proof-lab'),
 C('RT101','robotics-terminals','Sandboxed Terminals',100,[],'terminal-lab'),
 C('RT201','robotics-terminals','Device Docks & Governors',200,['RT101','VC101'],'terminal-lab'),
 C('IE101','intelligence-economics','Proof-Tier Pricing',100,[],'economy-lab'),
 C('IE201','intelligence-economics','Marketplaces & Credits',200,['IE101','VC201'],'economy-lab')];
var LABS=['causal-lab','arena-lab','village-lab','proof-lab','terminal-lab','economy-lab'].map(function(id){
 return{lab_id:id,status:'draft_not_wired',live:false,rule:'prereg before experiment; proposer!=verifier!=adversary'};});
function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 return '{'+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+':'+canonical(v[k]);}).join(',')+'}';}
function sha256(s){try{var c=(typeof require!=='undefined')&&require('crypto');
 if(c)return c.createHash('sha256').update(s,'utf8').digest('hex');}catch(e){}
 var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}
 return 'fnv1a32-'+('0000000'+(h>>>0).toString(16)).slice(-8);}
function clone(v){return JSON.parse(JSON.stringify(v));}
var GENESIS=sha256('aethyro-institute-library-genesis-v1');
function buildModel(){var m={version:1,name:'Aethyro Institute Campus',
 prereg:'docs/arena-institute-campus-prereg-2026-12-30.md',ceiling:CEILING,
 public_claim:false,live_write:false,simulated:false,promotion:'none',feed:'none',
 counts:{courses:COURSES.length,labs:LABS.length,students_enrolled:0,faculty_appointed:0,
  papers_in_library:0,graduates:0,quests_open:0,news_published:0},
 courses:clone(COURSES),labs:clone(LABS),
 library:{genesis_hash:GENESIS,entries:[],append_rule:'council separated + adversarial review passed + result positive|negative + hypothesis hash; negative same terms'},
 commencement:{status:'draft_not_wired',live:false,rule:'graduation evidence only; seasons tier-separated; engagement never evidence; honors by retention+wrong_pass=0'},
 seasons:['spring','summer','autumn','winter'].map(function(s){return{season:s,status:'draft_not_wired',live:false};}),
 research_board:{status:'draft_not_wired',live:false,quest_rule:'deficit cluster >=10 + diversity + provenance + human review; ABSTAIN alone establishes nothing'},
 news_desk:{status:'draft_not_wired',live:false,source:'cited-feed quarantine',daily_cap:3,auto_promote:false,
  overlap_gate:0.48,rule:'quarantine only; release notes to release_note bucket; publish Terry tap; engagement never evidence'}};
 m.model_hash=sha256(canonical(m));return m;}
function validateDag(courses){var ids={};courses.forEach(function(c){ids[c.course_id]=c;});
 for(var i=0;i<courses.length;i++){var c=courses[i];
  for(var j=0;j<c.prereqs.length;j++)if(!ids[c.prereqs[j]])return{ok:false,reason:'missing_prereq:'+c.prereqs[j]};}
 var state={};function visit(id){if(state[id]===1)return false;if(state[id]===2)return true;
  state[id]=1;var c=ids[id];for(var k=0;k<c.prereqs.length;k++)if(!visit(c.prereqs[k]))return false;
  state[id]=2;return true;}
 for(var n in ids)if(!visit(n))return{ok:false,reason:'cycle'};
 return{ok:true};}
function appendPaper(lib,p){p=p||{};
 if(!p.paper_id||!/^[0-9a-f]{64}$/.test(p.hypothesis_hash||''))return{ok:false,reason:'hypothesis_hash_required'};
 if(['positive','negative'].indexOf(p.result)<0)return{ok:false,reason:'result_required'};
 if(p.adversarial_review_passed!==true)return{ok:false,reason:'adversarial_review_required'};
 var ids=[p.proposer,p.verifier,p.adversary];
 if(ids.some(function(x){return!x;})||new Set(ids).size!==3)return{ok:false,reason:'self_grading_denied'};
 if(lib.entries.some(function(e){return e.paper_id===p.paper_id;}))return{ok:false,reason:'duplicate_paper'};
 var prev=lib.entries.length?lib.entries[lib.entries.length-1].entry_hash:lib.genesis_hash;
 var entry={paper_id:p.paper_id,result:p.result,hypothesis_hash:p.hypothesis_hash,prev_hash:prev};
 entry.entry_hash=sha256(canonical(entry));
 return{ok:true,library:{genesis_hash:lib.genesis_hash,entries:lib.entries.concat([entry])},entry:entry};}
function verifyLibrary(lib){var prev=lib.genesis_hash;
 for(var i=0;i<lib.entries.length;i++){var e=lib.entries[i];
  if(e.prev_hash!==prev)return{ok:false,reason:'chain_break:'+i};
  var copy=clone(e);delete copy.entry_hash;
  if(e.entry_hash!==sha256(canonical(copy)))return{ok:false,reason:'tamper:'+i};
  prev=e.entry_hash;}
 return{ok:true,entries:lib.entries.length};}
function questEligible(d){d=d||{};
 return d.cluster_size>=10&&d.diversity===true&&d.provenance===true&&d.human_review===true?
  {ok:true}:{ok:false,reason:'quest_evidence_missing'};}
function newsDeskCheck(cfg){cfg=cfg||{};
 return cfg.daily_cap===3&&cfg.auto_promote===false&&cfg.overlap_gate===0.48&&cfg.quarantine_only===true?
  {ok:true}:{ok:false,reason:'news_desk_config_denied'};}
function commencementEligible(e){e=e||{};
 return e.fresh_unseen_n>=200&&e.wrong_pass===0&&e.retention_passed===true?
  {ok:true}:{ok:false,reason:'graduation_evidence_missing'};}
function validateModel(m){var errs=[];
 if(!m)return{ok:false,errors:['model_required']};
 if(m.public_claim!==false)errs.push('public_claim');
 if(m.live_write!==false)errs.push('live_write');
 if(m.simulated!==false)errs.push('simulated');
 if(m.promotion!=='none')errs.push('promotion');
 var c=m.counts||{};
 if(c.students_enrolled!==0||c.faculty_appointed!==0||c.papers_in_library!==0||
    c.graduates!==0||c.quests_open!==0||c.news_published!==0)errs.push('invented_counts');
 if(!validateDag(m.courses||[]).ok)errs.push('course_dag');
 (m.labs||[]).forEach(function(l){if(l.live!==false||l.status!=='draft_not_wired')errs.push('lab_live:'+l.lab_id);});
 if(!m.library||m.library.entries.length!==0)errs.push('library_not_empty');
 if(!m.news_desk||m.news_desk.daily_cap!==3||m.news_desk.auto_promote!==false||
    m.news_desk.live!==false)errs.push('news_desk');
 if(!m.commencement||m.commencement.live!==false)errs.push('commencement_live');
 var copy=clone(m);var h=copy.model_hash;delete copy.model_hash;
 if(h!==sha256(canonical(copy)))errs.push('model_hash');
 return{ok:errs.length===0,errors:errs};}
var api={buildModel:buildModel,validateModel:validateModel,validateDag:validateDag,
 appendPaper:appendPaper,verifyLibrary:verifyLibrary,questEligible:questEligible,
 newsDeskCheck:newsDeskCheck,commencementEligible:commencementEligible,COURSES:COURSES,LABS:LABS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.ArenaInstituteCampus=api;})(typeof window!=='undefined'?window:globalThis);
