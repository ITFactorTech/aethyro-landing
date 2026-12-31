// Promo Ultimate: 4 real-schema claims AND Promo6 nested bundle. Fail-closed.
(function(root){'use strict';var promo6=null;
try{if(typeof require!=='undefined')promo6=require('./arena-promo6.js');}catch(e){}
if(!promo6&&root.ArenaPromo6)promo6=root.ArenaPromo6;
function abstain(w){return{verdict:'ABSTAIN',kind:'promo_ultimate_elites',claimed:null,computed:null,confidence:0,abstainMeter:100,steps:[{label:'Abstain',detail:w}],receipt:{verdict:'ABSTAIN',live_write:false}};}
function kv(s){var o={};s.trim().split(/\s+/).slice(1).forEach(function(p){var i=p.indexOf('=');if(i>0)o[p.slice(0,i)]=p.slice(i+1);});return o;}
function days(a,b){return Math.round((Date.parse(b)-Date.parse(a))/86400000);}
function checkSEC(o){if(!/^\d{10}$/.test(o.cik||''))return'REJECT';
 var m=/^(\d{10})-(\d{2})-(\d{6})$/.exec(o.accession||'');if(!m||m[1]!==o.cik)return'REJECT';
 var prior=+o.revenue_prior,cur=+o.revenue_current,g=+o.growth_pct;
 if(!(prior>0&&cur>0&&isFinite(g)))return'ABSTAIN';
 return Math.abs(((cur-prior)/prior*100)-g)<=0.11?'ANSWER':'REJECT';}
function checkSAM(o){if(!/^\d{6}$/.test(o.naics||''))return'REJECT';
 if(['SBA','8A','WOSB','EDWOSB','SDVOSBC','NONE'].indexOf(o.set_aside)===-1)return'REJECT';
 if(!o.notice||o.notice.length<8)return'REJECT';
 var d=days(o.posted,o.deadline);if(!isFinite(d)||d<=0)return'REJECT';
 return d===+o.window_days?'ANSWER':'REJECT';}
function checkArxiv(o){var m=/^(\d{2})(\d{2})\.(\d{5})$/.exec(o.id||'');
 if(!m||+m[2]<1||+m[2]>12)return'REJECT';
 if(['cs.AI','cs.LG','cs.CL','math.CO','physics.gen-ph','q-bio.NC','stat.ML','econ.EM'].indexOf(o.category)===-1)return'REJECT';
 if(!(/^v[1-9]\d*$/.test(o.version||'')))return'REJECT';
 return Date.parse(o.updated)>=Date.parse(o.published)?'ANSWER':'REJECT';}
function checkOA(o){if(!/^W\d+$/.test(o.id||''))return'REJECT';
 var y=+o.year,c=+o.cited_by;if(!(y>=1900&&y<=2027&&c>=0&&Number.isInteger(c)))return'REJECT';
 if(['gold','green','hybrid','bronze','closed'].indexOf(o.oa_status)===-1)return'REJECT';
 return ((o.is_oa==='true')===(o.oa_status!=='closed'))?'ANSWER':'REJECT';}
var CHECKS={SEC:checkSEC,SAM:checkSAM,ARXIV:checkArxiv,OPENALEX:checkOA};
function check(text){var t=String(text==null?'':text).trim();
 if(t.indexOf('ULTIMATE[')!==0){return promo6?promo6.check(text):abstain('no promo6 delegate');}
 var close=t.indexOf('] AND ');
 if(close===-1)return abstain('ULTIMATE shape malformed: fail-closed');
 var inner=t.slice(9,close),bundle=t.slice(close+6);
 var parts=inner.split(';').map(function(s){return s.trim();});
 if(parts.length!==4)return abstain('exactly 4 real-schema claims required');
 var verdicts={},steps=[];
 for(var i=0;i<4;i++){var name=parts[i].split(/\s+/)[0];
  if(!CHECKS[name]||verdicts[name])return abstain('unknown/duplicate schema '+name);
  verdicts[name]=CHECKS[name](kv(parts[i]));
  steps.push({label:name,detail:verdicts[name]+' real-schema consistency'});}
 if(!promo6)return abstain('promo6 unavailable');
 var b=promo6.check(bundle);steps.push({label:'Promo6 bundle',detail:b.verdict});
 var all=Object.values(verdicts).concat([b.verdict]);
 var verdict=all.indexOf('REJECT')!==-1?'REJECT':all.every(function(v){return v==='ANSWER';})?'ANSWER':'ABSTAIN';
 steps.push({label:'Verdict',detail:verdict+' Kleene AND elites'});
 return{verdict:verdict,kind:'promo_ultimate_elites',claimed:verdict,computed:verdict,
  confidence:verdict==='ABSTAIN'?0:100,abstainMeter:verdict==='ABSTAIN'?100:0,steps:steps,
  receipt:{verdict:verdict,live_write:false,schema_verdicts:verdicts,bundle_verdict:b.verdict,
   sources_bundle_sha256:'65320b09e7a759ddb80c0b3ebb9285501f0581bf2706a11255578290916bd4bf'}};}
var api={check:check,family:'arena.promo_ultimate.elites_real_schema',live_write:false,CHECKS:CHECKS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.ArenaPromoUltimate=api;
})(typeof window!=='undefined'?window:globalThis);
