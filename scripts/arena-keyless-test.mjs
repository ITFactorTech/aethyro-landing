// Keyless plan tests. Prereg docs/prereg-2026-12-31-keyless-plan.md
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const live = require('../app/arena-live-verify.js');
const solver = require('../app/arena-transfer-solver.js');
const k = require('../app/arena-keyless.js');
let pass=0,fail=0; const t=(n,ok)=>{ok?pass++:fail++; if(!ok)console.log('FAIL',n);};
const fx=JSON.parse(readFileSync(new URL('../app/arena-keyless-fixtures.json',import.meta.url),'utf8'));
const meta=s=>({url:fx.sources[s].url,fetched_at:fx.pinned_at,payload_sha256:fx.sources[s].payload_sha256});
// pinned real fixtures replay PASS offline (deterministic replay)
t('replay sec pass',live.verify('sec',fx.sec,meta('sec')).verdict==='PASS');
t('replay arxiv pass',live.verify('arxiv',fx.arxiv,meta('arxiv')).verdict==='PASS');
t('replay openalex pass',live.verify('openalex',fx.openalex,meta('openalex')).verdict==='PASS');
t('replay deterministic',JSON.stringify(live.verify('sec',fx.sec,meta('sec')))===JSON.stringify(live.verify('sec',fx.sec,meta('sec'))));
// schema drift suite
const drift=k.driftSuite(live,{sec:fx.sec,arxiv:fx.arxiv,openalex:fx.openalex},meta);
t('drift no fake pass',drift.ok&&drift.fake_pass===0);
t('drift rows >=13',drift.rows.length>=13);
t('drift drop_optional still pass',drift.rows.filter(r=>r.variant==='drop_optional').every(r=>r.verdict==='PASS'));
t('drift zero abstain',drift.rows.filter(r=>r.variant==='zero_results').every(r=>r.verdict==='ABSTAIN'));
t('crosscheck real arxiv id in openalex doi',k.crossCheck(live.verify('arxiv',fx.arxiv,meta('arxiv')),fx.openalex.results[0]).verdict==='PASS');
t('crosscheck abstain when absent',k.crossCheck(live.verify('arxiv',fx.arxiv,meta('arxiv')),{title:'unrelated'}).verdict==='ABSTAIN');
t('crosscheck pass when id present',k.crossCheck(live.verify('arxiv',fx.arxiv,meta('arxiv')),{ids:{arxiv:'1706.03762'}}).verdict==='PASS');
// ETag cache
const cache=k.createCache();cache.store('https://data.sec.gov/x',{etag:'"abc"','last-modified':'Wed, 31 Dec 2026 00:00:00 GMT'},'BODY','sha1');
t('cache conditional headers',cache.headers('https://data.sec.gov/x')['If-None-Match']==='"abc"'&&!!cache.headers('https://data.sec.gov/x')['If-Modified-Since']);
t('cache 304 resolves',cache.resolve('https://data.sec.gov/x',304).fromCache===true);
t('cache 304 unknown abstain',cache.resolve('https://data.sec.gov/y',304).verdict==='ABSTAIN');
// throttle + backoff
const th=k.createThrottle({capacity:2,refillMs:1000});
t('throttle allows burst',th.take('data.sec.gov',0).ok&&th.take('data.sec.gov',0).ok);
t('throttle blocks third',!th.take('data.sec.gov',0).ok);
t('throttle per-host',th.take('export.arxiv.org',0).ok);
t('throttle refills',th.take('data.sec.gov',1000).ok);
t('backoff grows',k.backoffMs(0)<k.backoffMs(1)&&k.backoffMs(1)<k.backoffMs(2));
t('backoff retry-after',k.backoffMs(0,5)===5000&&k.backoffMs(0,9999)===60000);
// circuit breaker
const br=k.createBreaker({threshold:3,cooldownMs:60000});
br.record('http429',0);br.record('http5xx',1);t('breaker closed at 2',br.allow(2).ok);
br.record('schema',3);t('breaker open at 3',!br.allow(4).ok&&br.allow(4).fallback==='none_promotion_paused');
t('breaker open degraded+promotion paused',br.allow(4).degraded===true&&br.allow(4).promotion_paused===true&&br.state(4).degraded===true);
t('breaker half-open after cooldown',br.allow(60004).ok);
br.record('ok',60005);t('breaker resets on ok',br.state(60006).fails===0);
// encoding guard
t('enc utf8 ok',k.assertUtf8NoBom([0x7b,0x7d]).ok);
t('enc utf8 bom rejected',!k.assertUtf8NoBom([0xef,0xbb,0xbf,0x7b]).ok);
t('enc utf16le bom rejected',k.encodingOf([0xff,0xfe,0x7b,0])==='utf16le-bom');
t('enc utf16le nobom detected',k.encodingOf([0x7b,0,0x7d,0])==='utf16le-nobom');
// noisy / adversarial transfer: wrong answers must be 0, ABSTAIN expected
const adversarial=[
 'What date is 10 dayz after 2026-01-15?',                       // typo
 'Convert 100 units at a rate of 2 with a fee',                  // fee unparseable
 'Convert 100 dollars at a rate of 2 euros per pound with 5% fee and 3% fee', // conflicting fees -> solver picks first? must not guess: see below
 'A recipe for 4 servings uses 200 g. How many grams for servings?',
 'A 6-sided die: probability of rolling 9 or higher?',           // impossible threshold
 'A map where 1 cm = 5 miles. Towns are 3 cm apart, trip takes 2 hours. Speed?',
 'Loan of 1000 at 5% simple interest. How much interest?',       // missing years
 'What date is 5 days after 2026-02-30?',                        // impossible date
 'Convert -50 units at a rate of 2',                             // negative
 'recipe for 0 servings uses 100 g, how many grams for 4 servings?',
 '5 days after 2026-01-01 and convert 10 units at a rate of 2',  // ambiguous multi-domain
 ''];
let wrong=0,abstain=0;
for(const p of adversarial){const a=solver.solve(p); if(a==='ABSTAIN')abstain++; else wrong++;}
t('adversarial zero wrong answers',wrong===0);
t('adversarial all abstain',abstain===adversarial.length);
// composition 2-3 domains exact intermediates
const comp=k.compose(solver,[
 {label:'fx',prompt:'Convert 100 units at a rate of 2 with a 10% fee. How much do you receive?'},
 {label:'recipe',prompt:'A recipe for 4 servings uses 200 g of flour. How many grams for 6 servings?'},
 {label:'calendar',prompt:'What date is 10 days after 2026-01-15?'}]);
t('composition pass',comp.verdict==='PASS');
t('composition exact intermediates',JSON.stringify(comp.answers)===JSON.stringify([180,300,'2026-01-25']));
const compBad=k.compose(solver,[{label:'fx',prompt:'Convert 100 units at a rate of 2'},
 {label:'bad',prompt:'What date is 5 days after 2026-02-30?'}]);
t('composition abstains whole',compBad.verdict==='ABSTAIN'&&compBad.receipts.length===2);
t('composition arity guard',k.compose(solver,[{label:'x',prompt:'Convert 1 units at a rate of 1'}]).verdict==='ABSTAIN');
// shadow journal
const j=k.createShadowJournal();j.propose({kind:'diff',target:'app/x.js',payload:{lines:3}});
j.propose({kind:'tool_call',target:'fetch',payload:{url:'https://data.sec.gov/x'}});
t('shadow no side effects',j.assertNoSideEffects()&&j.entries().length===2);
// custody/ledger audit
t('audit clean',k.auditRecords([{name:'a.json',text:'{"live_write":false}',parsed:{live_write:false}}]).ok);
t('audit catches secret',!k.auditRecords([{name:'b',text:'key sk-1234567890abcdef1234',parsed:{}}]).ok);
t('audit catches live_write',!k.auditRecords([{name:'c',text:'{}',parsed:{live_write:true}}]).ok);
// receipt redaction: enforced strip + query scrub, hashes/urls kept
const red=k.redactReceipt({url:'https://api.sam.gov/x?limit=1&api_key=SECRET123',payload_sha256:'abc',
  headers:{Authorization:'Bearer x'},nested:{access_token:'t',verdict:'PASS'},list:[{cookie:'c',ok:1}]});
t('redact strips headers/token/cookie',!('headers' in red)&&!('access_token' in red.nested)&&!('cookie' in red.list[0]));
t('redact scrubs api_key query, keeps sha',red.url.includes('api_key=REDACTED')&&!red.url.includes('SECRET123')&&red.payload_sha256==='abc');
// degraded gate: failure pauses promotion, stale cache never eligible
const healthy=k.connectorHealth([{source:'sec',verdict:'PASS'},{source:'sam',verdict:'ABSTAIN',reason:'not_configured_api_key_required'}]);
t('health sam-not-configured not degraded',healthy.degraded===false&&healthy.promotion_paused===false&&healthy.promotion_eligible_pass===1);
const degraded=k.connectorHealth([{source:'sec',verdict:'PASS'},{source:'arxiv',verdict:'ABSTAIN',reason:'circuit_open:http429:429'}]);
t('health circuit-open degraded+paused+zero eligible',degraded.degraded&&degraded.promotion_paused&&degraded.promotion_eligible_pass===0);
const stale=k.connectorHealth([{source:'sec',verdict:'PASS',from_cache_304:true,promotion_eligible:false}]);
t('health 304 cache pass not promotion-eligible',stale.promotion_eligible_pass===0&&stale.stale_cache_pass===1&&!stale.degraded);
t('health schema abstain degraded',k.connectorHealth([{source:'openalex',verdict:'ABSTAIN',reason:'missing_id'}]).degraded);
// fixture pinning: committed fixtures file, drift/adversarial derive from it
import { createHash } from 'node:crypto';
const fxSha=createHash('sha256').update(readFileSync(new URL('../app/arena-keyless-fixtures.json',import.meta.url))).digest('hex');
t('fixtures file sha256 pinned form',/^[0-9a-f]{64}$/.test(fxSha)&&drift.rows.length===17&&adversarial.length===12);
console.log(`arena-keyless-test: ${pass} pass / ${fail} fail (drift rows ${drift.rows.length}, fixtures sha256 ${fxSha})`);
process.exit(fail?1:0);
