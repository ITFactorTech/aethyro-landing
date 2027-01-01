// Keyless plan modules. Prereg docs/prereg-2026-12-31-keyless-plan.md
// sha256:60729d061da699ecdced74230c913ae90450d060c368a4b34df4d29a7e49f64d
// Pure, no network/keys. Fail-closed: malformed/ambiguous => ABSTAIN.
(function(root){'use strict';
function clone(v){return JSON.parse(JSON.stringify(v));}
// --- schema drift: mutate pinned fixtures, verdict must never fake PASS ---
function driftVariants(source,fixture){
  var out=[{name:'pinned',payload:clone(fixture)}];
  if(source==='sec'){
    var a=clone(fixture);delete a.tickers;delete a.exchanges;out.push({name:'drop_optional',payload:a});
    var b=clone(fixture);b.filings.recent={accessionNumber:[],form:[],filingDate:[]};out.push({name:'zero_results',payload:b});
    var c=clone(fixture);c.cik='not-a-cik';out.push({name:'mutate_cik',payload:c});
    var d=clone(fixture);d.filings.recent.form=[42];out.push({name:'mutate_form_type',payload:d});
    out.push({name:'malformed',payload:'<html>503</html>'});
  }else if(source==='openalex'){
    var e=clone(fixture);delete e.results[0].abstract_inverted_index;out.push({name:'drop_optional',payload:e});
    out.push({name:'zero_results',payload:{meta:{count:0,next_cursor:null},results:[]}});
    var f=clone(fixture);f.results[0].cited_by_count='many';out.push({name:'mutate_cited_type',payload:f});
    var g=clone(fixture);g.meta={count:1,next_cursor:'cursor-abc'};out.push({name:'cursor_pagination',payload:g});
    out.push({name:'malformed',payload:null});
  }else if(source==='arxiv'){
    out.push({name:'zero_results',payload:'<feed><opensearch:totalResults>0</opensearch:totalResults></feed>'});
    out.push({name:'malformed_xml',payload:'<feed><entry><id>broken'});
    out.push({name:'empty',payload:''});
    out.push({name:'pagination_boundary',payload:String(fixture).replace('</feed>','<opensearch:startIndex>0</opensearch:startIndex><opensearch:itemsPerPage>1</opensearch:itemsPerPage></feed>')});
  }
  return out;
}
function driftSuite(live,fixtures,metaFor){
  var rows=[];
  Object.keys(fixtures).forEach(function(src){
    driftVariants(src,fixtures[src]).forEach(function(v){
      var r=live.verify(src,v.payload,metaFor(src));
      rows.push({source:src,variant:v.name,verdict:r.verdict,reason:r.reason});
    });
  });
  var bad=rows.filter(function(r){return /zero|malformed|empty|mutate/.test(r.variant)&&r.verdict==='PASS';});
  return {rows:rows,ok:bad.length===0,fake_pass:bad.length};
}
// cross-check: arXiv id appearing in OpenAlex title/doi-ish fields, SEC name token
function crossCheck(arxivReceipt,openalexWork){
  if(!arxivReceipt||arxivReceipt.verdict!=='PASS'||!openalexWork)return{verdict:'ABSTAIN',reason:'missing_input'};
  var id=String(arxivReceipt.record_id||'').replace(/v\d+$/,'');
  var hay=JSON.stringify(openalexWork).toLowerCase();
  return hay.indexOf(id.toLowerCase())>=0?{verdict:'PASS',matched:id}:{verdict:'ABSTAIN',reason:'arxiv_id_not_in_openalex_record',id:id};
}
// --- ETag cache ---
function createCache(){var m={};return{
  headers:function(url){var e=m[url];if(!e)return{};var h={};if(e.etag)h['If-None-Match']=e.etag;if(e.lastModified)h['If-Modified-Since']=e.lastModified;return h;},
  store:function(url,headers,body,sha){m[url]={etag:headers.etag||headers.ETag||null,lastModified:headers['last-modified']||null,body:body,sha256:sha||null};},
  resolve:function(url,status){var e=m[url];if(status===304&&e)return{fromCache:true,body:e.body,sha256:e.sha256};if(status===304)return{fromCache:false,verdict:'ABSTAIN',reason:'304_without_cache'};return{fromCache:false};},
  size:function(){return Object.keys(m).length;}
};}
// --- per-host token bucket + backoff (injected clock) ---
function createThrottle(opts){opts=opts||{};var cap=opts.capacity||2,refillMs=opts.refillMs||1000,buckets={};
  return{take:function(host,now){var b=buckets[host]||(buckets[host]={tokens:cap,last:now});
    b.tokens=Math.min(cap,b.tokens+Math.floor((now-b.last)/refillMs));if(now-b.last>=refillMs)b.last=now;
    if(b.tokens>=1){b.tokens--;return{ok:true,waitMs:0};}
    return{ok:false,waitMs:refillMs-(now-b.last)};}};}
function backoffMs(attempt,retryAfterSec){if(retryAfterSec)return Math.min(60000,retryAfterSec*1000);
  return Math.min(30000,500*Math.pow(2,attempt));}
// --- circuit breaker ---
function createBreaker(opts){opts=opts||{};var threshold=opts.threshold||3,cooldownMs=opts.cooldownMs||60000;
  var fails=0,openUntil=0,lastReason=null;
  return{
    record:function(outcome,now,detail){ // outcome: ok|http5xx|http429|schema|latency
      if(outcome==='ok'){fails=0;return{state:'closed',fails:0};}
      fails++;lastReason=outcome+(detail?':'+detail:'');
      if(fails>=threshold)openUntil=now+cooldownMs;
      return{state:fails>=threshold?'open':'closed',fails:fails,reason:lastReason};},
    allow:function(now){return now>=openUntil?{ok:true,halfOpen:openUntil>0}:{ok:false,verdict:'ABSTAIN',reason:'circuit_open:'+lastReason,fallback:'none_promotion_paused',degraded:true,promotion_paused:true,retryAt:openUntil};},
    state:function(now){var open=now<openUntil;return{open:open,degraded:open,promotion_paused:open,fails:fails,reason:lastReason};}
  };}
// --- encoding guard ---
function encodingOf(bytes){ // array-like of byte numbers
  if(bytes.length>=3&&bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf)return'utf8-bom';
  if(bytes.length>=2&&bytes[0]===0xff&&bytes[1]===0xfe)return'utf16le-bom';
  if(bytes.length>=2&&bytes[0]===0xfe&&bytes[1]===0xff)return'utf16be-bom';
  if(bytes.length>=4&&bytes[0]!==0&&bytes[1]===0&&bytes[2]!==0&&bytes[3]===0)return'utf16le-nobom';
  return'utf8';}
function assertUtf8NoBom(bytes){var e=encodingOf(bytes);
  return e==='utf8'?{ok:true,encoding:e}:{ok:false,encoding:e,reason:'expected_utf8_no_bom'};}
// --- composition: exact intermediate receipts, all-or-abstain ---
function compose(solver,steps){ // steps:[{label,prompt}]
  if(!Array.isArray(steps)||steps.length<2||steps.length>3)return{verdict:'ABSTAIN',reason:'need_2_to_3_steps',receipts:[]};
  var receipts=steps.map(function(s){return{label:s.label,prompt:s.prompt,answer:solver.solve(s.prompt)};});
  var abstained=receipts.filter(function(r){return r.answer==='ABSTAIN';});
  return abstained.length?{verdict:'ABSTAIN',reason:'step_abstained:'+abstained.map(function(r){return r.label;}).join(','),receipts:receipts}
    :{verdict:'PASS',receipts:receipts,answers:receipts.map(function(r){return r.answer;})};
}
// --- shadow journal: proposed actions only, zero side effects ---
function createShadowJournal(){var entries=[];
  return{propose:function(action){var e={seq:entries.length+1,kind:action.kind,target:action.target||null,
      payload:action.payload||null,executed:false,side_effects:0};entries.push(e);return e;},
    entries:function(){return clone(entries);},
    assertNoSideEffects:function(){return entries.every(function(e){return e.executed===false&&e.side_effects===0;});}};}
// --- custody/ledger audit over parsed records ---
var SECRET_RE=/(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|api[_-]?key\s*[:=]\s*["'][^"']{8,})/i;
function auditRecords(records){ // [{name,text,parsed}]
  var findings=[];
  records.forEach(function(r){
    if(SECRET_RE.test(r.text))findings.push({name:r.name,finding:'secret_pattern_present'});
    var p=r.parsed||{};
    if(p.live_write===true)findings.push({name:r.name,finding:'live_write_true'});
    if(p.public_claim===true)findings.push({name:r.name,finding:'public_claim_true'});
    if('reveal_verified' in p&&p.reveal_verified!==true&&p.verdict==='PASS')
      findings.push({name:r.name,finding:'pass_without_reveal_verified'});
  });
  return{ok:findings.length===0,checked:records.length,findings:findings};
}
// --- receipt redaction: enforced before any receipt is written ---
var SENSITIVE_KEY=/^(authorization|proxy-authorization|cookie|set-cookie|x-api-key|api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|token|secret|password|headers|request_headers|response_headers)$/i;
function redactReceipt(value){
  if(Array.isArray(value))return value.map(redactReceipt);
  if(value&&typeof value==='object'){var out={};
    Object.keys(value).forEach(function(key){
      if(!SENSITIVE_KEY.test(key))out[key]=redactReceipt(value[key]);});
    return out;}
  if(typeof value==='string')
    return value.replace(/([?&](?:api_key|access_token|token|key)=)[^&\s"']+/gi,'$1REDACTED');
  return value;
}
// --- degraded gate: failure pauses promotion, stale never counts ---
function connectorHealth(receipts){
  var degraded=[];
  (receipts||[]).forEach(function(r){
    var reason=String(r.reason||'');
    if(reason==='not_configured_api_key_required')return; // key-gated, excluded
    if(/^(circuit_open|http_|fetch_failed|payload_over_size_cap|304_without_cache)/.test(reason)
       ||(r.verdict==='ABSTAIN'&&reason)
       ||r.verdict==='FAIL')
      degraded.push({source:r.source,reason:reason||r.verdict});
  });
  var eligible=(receipts||[]).filter(function(r){
    return r.verdict==='PASS'&&!r.from_cache_304;}).length;
  return{degraded:degraded.length>0,degraded_reasons:degraded,
    promotion_paused:degraded.length>0,
    promotion_eligible_pass:degraded.length>0?0:eligible,
    stale_cache_pass:(receipts||[]).filter(function(r){
      return r.verdict==='PASS'&&r.from_cache_304;}).length};
}
var api={driftVariants:driftVariants,driftSuite:driftSuite,crossCheck:crossCheck,
  redactReceipt:redactReceipt,connectorHealth:connectorHealth,
  createCache:createCache,createThrottle:createThrottle,backoffMs:backoffMs,
  createBreaker:createBreaker,encodingOf:encodingOf,assertUtf8NoBom:assertUtf8NoBom,
  compose:compose,createShadowJournal:createShadowJournal,auditRecords:auditRecords,
  live_write:false};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.ArenaKeyless=api;
})(typeof window!=='undefined'?window:globalThis);
