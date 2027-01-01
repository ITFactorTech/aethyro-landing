// Live read-only fetch + quarantine verify: SEC / SAM / arXiv / OpenAlex.
// Prereg: docs/prereg-2026-12-31-live-realworld-transfer-lane.md
// GET only, allowlisted hosts, size cap, timeout, payload SHA-256 cited
// in every receipt. Fetched bytes are quarantined: parsed as data only,
// never executed/rendered, never sent to a model. SAM needs SAM_API_KEY
// in environment (Terry-gated); without it the receipt is ABSTAIN
// not_configured — never a fake PASS. Key is never logged or written.
// Usage: node scripts/arena-live-fetch.mjs [--out app/arena-live-verify-receipt.json]
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const live = require('../app/arena-live-verify.js');
const keyless = require('../app/arena-keyless.js');
// Keyless guardrails: ETag cache, per-host throttle, circuit breaker.
const cache = keyless.createCache();
const throttle = keyless.createThrottle({capacity:2,refillMs:1000});
const breakers = {}; const breakerFor=h=>breakers[h]||(breakers[h]=keyless.createBreaker({threshold:3,cooldownMs:60000}));

const UA = 'AethyroArenaLiveVerify/1.0 (read-only research; contact via aethyro.com)';
const MAX_BYTES = 2_000_000, TIMEOUT_MS = 20_000;
// No-API-key expansion (prereg addendum 2026-12-31): 3 records per
// keyless source; SAM stays ABSTAIN not_configured without a key.
const TARGETS = [
  { source: 'sec', url: 'https://data.sec.gov/submissions/CIK0000320193.json', kind: 'json' },
  { source: 'sec', url: 'https://data.sec.gov/submissions/CIK0000789019.json', kind: 'json' },
  { source: 'sec', url: 'https://data.sec.gov/submissions/CIK0001018724.json', kind: 'json' },
  { source: 'arxiv', url: 'https://export.arxiv.org/api/query?id_list=1706.03762', kind: 'text' },
  { source: 'arxiv', url: 'https://export.arxiv.org/api/query?id_list=2005.14165', kind: 'text' },
  { source: 'arxiv', url: 'https://export.arxiv.org/api/query?id_list=1512.03385', kind: 'text' },
  { source: 'openalex', url: 'https://api.openalex.org/works/W2626778328?select=id,title,publication_year,cited_by_count,open_access', kind: 'json' },
  { source: 'openalex', url: 'https://api.openalex.org/works/https://doi.org/10.1109/CVPR.2016.90?select=id,title,publication_year,cited_by_count,open_access', kind: 'json' },
  { source: 'openalex', url: 'https://api.openalex.org/works/https://doi.org/10.18653/v1/N19-1423?select=id,title,publication_year,cited_by_count,open_access', kind: 'json' },
  { source: 'sam', url: 'https://api.sam.gov/opportunities/v2/search?limit=1&postedFrom=12/01/2026&postedTo=12/31/2026', kind: 'json', needsKey: true },
];
async function fetchOne(t) {
  const fetched_at = new Date().toISOString();
  if (!live.isAllowlisted(t.url))
    return live.verify(t.source, null, { url: t.url, fetched_at });
  if (t.needsKey && !process.env.SAM_API_KEY)
    return live.verify(t.source, null, { url: t.url, fetched_at, configured: false });
  const url = t.needsKey ? t.url + '&api_key=' + encodeURIComponent(process.env.SAM_API_KEY) : t.url;
  const host = new URL(t.url).hostname;
  const gate = breakerFor(host).allow(Date.now());
  if (!gate.ok) return { ...live.verify(t.source, null, { url: t.url, fetched_at }), reason: gate.reason, fallback: gate.fallback };
  const slot = throttle.take(host, Date.now());
  if (!slot.ok) await new Promise(r => setTimeout(r, slot.waitMs));
  try {
    let res = await fetch(url, { method: 'GET', redirect: 'manual',
      headers: { 'User-Agent': UA, 'Accept': 'application/json, application/atom+xml, text/xml', ...cache.headers(t.url) },
      signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 429 || res.status >= 500) { // one retry, exp backoff / Retry-After
      breakerFor(host).record(res.status === 429 ? 'http429' : 'http5xx', Date.now(), String(res.status));
      await new Promise(r => setTimeout(r, keyless.backoffMs(0, Number(res.headers.get('retry-after')) || 0)));
      res = await fetch(url, { method: 'GET', redirect: 'manual',
        headers: { 'User-Agent': UA, 'Accept': 'application/json, application/atom+xml, text/xml', ...cache.headers(t.url) },
        signal: AbortSignal.timeout(TIMEOUT_MS) });
    }
    if (res.status === 304) {
      const hit = cache.resolve(t.url, 304);
      if (!hit.fromCache) return { ...live.verify(t.source, null, { url: t.url, fetched_at }), reason: hit.reason };
      breakerFor(host).record('ok', Date.now());
      const payload304 = t.kind === 'json' ? JSON.parse(hit.body) : hit.body;
      return { ...live.verify(t.source, payload304, { url: t.url, fetched_at, payload_sha256: hit.sha256 }), from_cache_304: true, promotion_eligible: false };
    }
    if (res.status >= 300 && res.status < 400)
      return live.verify(t.source, null, { url: t.url, fetched_at });
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_BYTES)
      return { ...live.verify(t.source, null, { url: t.url, fetched_at }), reason: 'payload_over_size_cap' };
    const sha = createHash('sha256').update(buf).digest('hex');
    if (!res.ok) { breakerFor(host).record(res.status === 429 ? 'http429' : 'http5xx', Date.now(), String(res.status));
      return { ...live.verify(t.source, null, { url: t.url, fetched_at, payload_sha256: sha }),
        reason: 'http_' + res.status }; }
    cache.store(t.url, { etag: res.headers.get('etag'), 'last-modified': res.headers.get('last-modified') }, buf.toString('utf8'), sha);
    breakerFor(host).record('ok', Date.now());
    const payload = t.kind === 'json' ? JSON.parse(buf.toString('utf8')) : buf.toString('utf8');
    const verdict = live.verify(t.source, payload, { url: t.url, fetched_at, payload_sha256: sha });
    if (verdict.verdict === 'ABSTAIN') breakerFor(host).record('schema', Date.now(), verdict.reason);
    return verdict;
  } catch (e) {
    return { ...live.verify(t.source, null, { url: t.url, fetched_at }),
      reason: 'fetch_failed:' + String(e && e.name || 'error') };
  }
}
const receipts = [];
for (const t of TARGETS) {
  receipts.push(await fetchOne(t));
  await new Promise(r => setTimeout(r, 1100)); // polite sequential delay
}
const out = { kind: 'arena_live_verify_run', generated_at: new Date().toISOString(),
  prereg: 'docs/prereg-2026-12-31-live-realworld-transfer-lane.md',
  prereg_sha256: '604517abfece536fb24f6f3170aab7be1078c08e55ec6a1e62a5f74221987c6e',
  prereg_addendum: 'docs/prereg-2026-12-31-live-nokeys-transfer-solver.md',
  prereg_addendum_sha256: 'ad1eade496e78ca34953525c12fb3e2cb29dd1011f67f603074fcfdc87a68227',
  summary: { pass: receipts.filter(r => r.verdict === 'PASS').length,
    fail: receipts.filter(r => r.verdict === 'FAIL').length,
    abstain: receipts.filter(r => r.verdict === 'ABSTAIN').length,
    total: receipts.length,
    by_source: Object.fromEntries(['sec', 'arxiv', 'openalex', 'sam'].map(src => [src, {
      pass: receipts.filter(r => r.source === src && r.verdict === 'PASS').length,
      fail: receipts.filter(r => r.source === src && r.verdict === 'FAIL').length,
      abstain: receipts.filter(r => r.source === src && r.verdict === 'ABSTAIN').length }])) },
  health: keyless.connectorHealth(receipts),
  receipts, quarantine: true, live_write: false, public_claim: false,
  ceiling: 'Live-record structural checks at fetch time only; not truth in the world, not general intelligence.' };
const idx = process.argv.indexOf('--out');
const path = idx >= 0 ? process.argv[idx + 1] : 'app/arena-live-verify-receipt.json';
writeFileSync(new URL('../' + path, import.meta.url),
  JSON.stringify(keyless.redactReceipt(out), null, 2) + '\n');
console.log(JSON.stringify(out.summary), JSON.stringify(out.health),
  receipts.map(r => r.source + '=' + r.verdict + (r.reason ? '(' + r.reason + ')' : '')).join(' '));
