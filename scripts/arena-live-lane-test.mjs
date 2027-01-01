// Live lane tests: verify engine, allowlist, transfer bench, honesty.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const live = require('../app/arena-live-verify.js');
const bench = require('../app/arena-transfer-bench.js');
const ultimate = require('../app/arena-promo-ultimate.js');
let pass = 0, fail = 0;
const t = (name, ok) => { ok ? pass++ : fail++; if (!ok) console.log('FAIL', name); };
const meta = (url) => ({ url, fetched_at: '2026-12-31T00:00:00Z', payload_sha256: 'a'.repeat(64) });

// allowlist fail-closed
t('allow sec', live.isAllowlisted('https://data.sec.gov/submissions/CIK0000320193.json'));
t('reject evil', !live.isAllowlisted('https://evil.example.com/x'));
t('reject http', !live.isAllowlisted('http://data.sec.gov/x'));
t('reject lookalike', !live.isAllowlisted('https://data.sec.gov.evil.com/x'));

// SEC
const secOk = { cik: 320193, name: 'Apple Inc.', filings: { recent: {
  accessionNumber: ['0000320193-26-000001'], form: ['10-K'], filingDate: ['2026-10-30'] } } };
t('sec pass', live.verify('sec', secOk, meta('https://data.sec.gov/submissions/CIK0000320193.json')).verdict === 'PASS');
const secBad = JSON.parse(JSON.stringify(secOk));
secBad.filings.recent.accessionNumber[0] = 'BADACCESSION';
t('sec bad accession fail', live.verify('sec', secBad, meta('https://data.sec.gov/x')).verdict === 'FAIL');
const secForm4 = JSON.parse(JSON.stringify(secOk));
secForm4.filings.recent.accessionNumber[0] = '0001140361-26-049908';
t('sec form4 filer cik differs still pass', live.verify('sec', secForm4, meta('https://data.sec.gov/x')).verdict === 'PASS');
t('sec malformed abstain', live.verify('sec', {}, meta('https://data.sec.gov/x')).verdict === 'ABSTAIN');
t('sec off-allowlist abstain', live.verify('sec', secOk, meta('https://evil.com/x')).verdict === 'ABSTAIN');

// SAM
t('sam unconfigured abstain', live.verify('sam', null,
  { ...meta('https://api.sam.gov/x'), configured: false }).reason === 'not_configured_api_key_required');
const samOk = { opportunitiesData: [{ noticeId: 'abc12345xyz', title: 'Services',
  naicsCode: '541511', postedDate: '2026-12-01', responseDeadLine: '2027-01-15' }] };
t('sam pass', live.verify('sam', samOk, meta('https://api.sam.gov/x')).verdict === 'PASS');
const samBad = JSON.parse(JSON.stringify(samOk));
samBad.opportunitiesData[0].responseDeadLine = '2026-11-01';
t('sam deadline fail', live.verify('sam', samBad, meta('https://api.sam.gov/x')).verdict === 'FAIL');

// arXiv
const atom = '<feed><entry><id>http://arxiv.org/abs/1706.03762v7</id>' +
  '<title>Attention Is All You Need</title><published>2017-06-12T00:00:00Z</published>' +
  '<updated>2023-08-02T00:00:00Z</updated>' +
  '<arxiv:primary_category term="cs.CL"/></entry></feed>';
t('arxiv pass', live.verify('arxiv', atom, meta('https://export.arxiv.org/api/query')).verdict === 'PASS');
t('arxiv garbage abstain', live.verify('arxiv', '<html>nope</html>', meta('https://export.arxiv.org/x')).verdict === 'ABSTAIN');

// OpenAlex
const oaOk = { results: [{ id: 'https://openalex.org/W2626778328', title: 'Attention',
  publication_year: 2017, cited_by_count: 100000,
  open_access: { is_oa: true, oa_status: 'gold' } }] };
t('openalex pass', live.verify('openalex', oaOk, meta('https://api.openalex.org/works')).verdict === 'PASS');
const oaBad = JSON.parse(JSON.stringify(oaOk));
oaBad.results[0].cited_by_count = -1;
t('openalex negative fail', live.verify('openalex', oaBad, meta('https://api.openalex.org/works')).verdict === 'FAIL');
t('unknown source abstain', live.verify('nope', {}, meta('https://api.openalex.org/works')).verdict === 'ABSTAIN');

// transfer bench: deterministic, n, domains, scoring bars, baseline abstains
const tasks = bench.generate(12345, 100);
t('bench n=600', tasks.length === 600);
t('bench domains', bench.DOMAINS.every(d => tasks.filter(x => x.domain === d).length === 100));
t('bench deterministic', JSON.stringify(bench.generate(12345, 100)) === JSON.stringify(tasks));
t('bench seed matters', JSON.stringify(bench.generate(999, 5)) !== JSON.stringify(bench.generate(12345, 5)));
const perfect = {}; tasks.forEach(x => perfect[x.id] = x.expected);
t('perfect passes', bench.score(tasks, perfect).all_pass === true);
t('all abstain fails bars', bench.score(tasks, {}).all_pass === false);
const oneWrongDomain = { ...perfect };
tasks.filter(x => x.domain === 'calendar').slice(0, 5)
  .forEach(x => oneWrongDomain[x.id] = '1999-01-01');
const judged = bench.score(tasks, oneWrongDomain);
t('domain fail not averaged away', judged.all_pass === false && judged.per_domain.calendar.pass === false);
t('baseline ultimate abstains on unseen prompts',
  tasks.slice(0, 60).every(x => ultimate.check(x.prompt).verdict === 'ABSTAIN'));

// honesty surfaces
const hub = readFileSync(new URL('../app/arena-live-lane.html', import.meta.url), 'utf8');
t('hub noindex', hub.includes('noindex'));
t('hub no GI claim', hub.includes('does <strong>not</strong> prove general'));
t('hub links organic intake', hub.includes('arena-organic-submit.html'));
t('hub solver status honest', hub.includes('custody scoring recorded 600/600'));
t('hub organic steps', hub.includes('<strong>Commit:</strong>') && hub.includes('<strong>Reveal:</strong>'));
const runReceipt = JSON.parse(readFileSync(new URL('../app/arena-live-verify-receipt.json', import.meta.url), 'utf8'));
t('live receipt summary consistent', runReceipt.summary.pass + runReceipt.summary.fail +
  runReceipt.summary.abstain === runReceipt.receipts.length);
t('sam never fake pass without key', runReceipt.receipts.filter(r => r.source === 'sam')
  .every(r => r.verdict !== 'PASS' || r.payload_sha256));
const ledger = JSON.parse(readFileSync(new URL('../app/arena-organic-ledger.json', import.meta.url), 'utf8'));
t('organic_new honest', Number.isInteger(ledger.organic_new) && ledger.live_write === false);

console.log(`arena-live-lane-test: ${pass} pass / ${fail} fail`);
process.exit(fail ? 1 : 0);
