// Aethyro Arena — Live real-world verification engine (quarantine).
// Prereg: docs/prereg-2026-12-31-live-realworld-transfer-lane.md
// sha256:604517abfece536fb24f6f3170aab7be1078c08e55ec6a1e62a5f74221987c6e
// Pure functions over already-fetched, quarantined payloads. No network,
// no execution of fetched content, no model calls. Verdict PASS means
// only: this live record at fetch time satisfied the stated checks.
// Malformed/missing/unconfigured => ABSTAIN (fail-closed), never PASS.
(function (root) {
  'use strict';
  var ALLOWLIST = ['data.sec.gov', 'api.sam.gov', 'export.arxiv.org', 'api.openalex.org'];
  var SOURCES = {
    sec: { host: 'data.sec.gov', name: 'SEC EDGAR submissions',
      docs: 'https://www.sec.gov/search-filings/edgar-application-programming-interfaces' },
    sam: { host: 'api.sam.gov', name: 'SAM.gov Get Opportunities',
      docs: 'https://open.gsa.gov/api/get-opportunities-public-api/' },
    arxiv: { host: 'export.arxiv.org', name: 'arXiv API',
      docs: 'https://info.arxiv.org/help/api/user-manual.html' },
    openalex: { host: 'api.openalex.org', name: 'OpenAlex API',
      docs: 'https://help.openalex.org/api/' }
  };
  function isAllowlisted(url) {
    try {
      var u = new URL(String(url));
      return u.protocol === 'https:' && ALLOWLIST.indexOf(u.hostname) !== -1;
    } catch (e) { return false; }
  }
  function receipt(source, url, fetchedAt, payloadSha256, recordId, checks, verdict, reason) {
    return { kind: 'arena_live_verify_receipt', source: source,
      source_name: SOURCES[source] ? SOURCES[source].name : null,
      docs: SOURCES[source] ? SOURCES[source].docs : null,
      url: url || null, fetched_at: fetchedAt || null,
      payload_sha256: payloadSha256 || null, record_id: recordId || null,
      checks: checks, verdict: verdict, reason: reason || null,
      quarantine: true, live_write: false, public_claim: false,
      ceiling: 'PASS = live record satisfied stated checks at fetch time only; not truth in the world, not general intelligence.' };
  }
  function abstain(source, url, fetchedAt, sha, reason) {
    return receipt(source, url, fetchedAt, sha, null, [], 'ABSTAIN', reason);
  }
  function finish(source, url, fetchedAt, sha, recordId, checks) {
    var failed = checks.filter(function (c) { return !c.ok; });
    return receipt(source, url, fetchedAt, sha, recordId, checks,
      failed.length ? 'FAIL' : 'PASS',
      failed.length ? 'failed checks: ' + failed.map(function (c) { return c.name; }).join(',') : null);
  }
  function chk(name, ok, detail) { return { name: name, ok: !!ok, detail: String(detail == null ? '' : detail) }; }

  // SEC EDGAR submissions JSON: {cik, name, filings:{recent:{accessionNumber[],form[],filingDate[]}}}
  function verifySEC(payload, meta) {
    meta = meta || {};
    if (!payload || typeof payload !== 'object') return abstain('sec', meta.url, meta.fetched_at, meta.payload_sha256, 'payload_not_object');
    var cik = String(payload.cik == null ? '' : payload.cik).padStart(10, '0');
    var recent = payload.filings && payload.filings.recent;
    if (!/^\d{10}$/.test(cik) || !recent || !Array.isArray(recent.accessionNumber) ||
        !recent.accessionNumber.length)
      return abstain('sec', meta.url, meta.fetched_at, meta.payload_sha256, 'missing_cik_or_filings');
    var acc = String(recent.accessionNumber[0]);
    var checks = [
      chk('cik_10_digit', /^\d{10}$/.test(cik), cik),
      chk('entity_name_present', typeof payload.name === 'string' && payload.name.length > 0, payload.name),
      chk('accession_format', /^\d{10}-\d{2}-\d{6}$/.test(acc), acc),
      chk('accession_filer_cik_10_digit', /^\d{10}$/.test(acc.slice(0, 10)), acc.slice(0, 10) + ' (filer CIK; may differ from subject CIK e.g. Form 4)'),
      chk('form_present', Array.isArray(recent.form) && typeof recent.form[0] === 'string' && recent.form[0].length > 0, recent.form && recent.form[0]),
      chk('filing_date_parseable', Array.isArray(recent.filingDate) && isFinite(Date.parse(recent.filingDate[0])), recent.filingDate && recent.filingDate[0])
    ];
    return finish('sec', meta.url, meta.fetched_at, meta.payload_sha256, 'CIK' + cik + '/' + acc, checks);
  }

  // SAM.gov opportunities JSON: {opportunitiesData:[{noticeId,title,naicsCode,postedDate,responseDeadLine,typeOfSetAside}]}
  function verifySAM(payload, meta) {
    meta = meta || {};
    if (meta.configured === false)
      return abstain('sam', meta.url, meta.fetched_at, meta.payload_sha256, 'not_configured_api_key_required');
    if (!payload || !Array.isArray(payload.opportunitiesData) || !payload.opportunitiesData.length)
      return abstain('sam', meta.url, meta.fetched_at, meta.payload_sha256, 'missing_opportunities');
    var o = payload.opportunitiesData[0];
    var posted = Date.parse(o.postedDate), deadline = Date.parse(o.responseDeadLine);
    var checks = [
      chk('notice_id_present', typeof o.noticeId === 'string' && o.noticeId.length >= 8, o.noticeId),
      chk('title_present', typeof o.title === 'string' && o.title.length > 0, o.title),
      chk('naics_6_digit', /^\d{6}$/.test(String(o.naicsCode || '')), o.naicsCode),
      chk('posted_parseable', isFinite(posted), o.postedDate),
      chk('deadline_after_posted', isFinite(posted) && isFinite(deadline) && deadline > posted, o.responseDeadLine)
    ];
    return finish('sam', meta.url, meta.fetched_at, meta.payload_sha256, String(o.noticeId), checks);
  }

  // arXiv Atom XML (text). Regex extraction only; XML is never executed/rendered.
  function verifyArxiv(xml, meta) {
    meta = meta || {};
    if (typeof xml !== 'string' || xml.indexOf('<feed') === -1)
      return abstain('arxiv', meta.url, meta.fetched_at, meta.payload_sha256, 'payload_not_atom_feed');
    function tag(name) {
      var m = new RegExp('<' + name + '[^>]*>([^<]+)</' + name + '>').exec(xml);
      return m ? m[1].trim() : null;
    }
    var entry = xml.split('<entry>')[1] || '';
    function etag(name) {
      var m = new RegExp('<' + name + '[^>]*>([^<]+)</' + name + '>').exec(entry);
      return m ? m[1].trim() : null;
    }
    var idUrl = etag('id'), title = etag('title');
    var published = etag('published'), updated = etag('updated');
    var idm = /arxiv\.org\/abs\/(\d{4}\.\d{4,5})(v\d+)?$/.exec(idUrl || '');
    var cat = /<arxiv:primary_category[^>]*term="([^"]+)"/.exec(entry);
    if (!idm || !title) return abstain('arxiv', meta.url, meta.fetched_at, meta.payload_sha256, 'missing_entry_id_or_title');
    var checks = [
      chk('arxiv_id_format', !!idm, idUrl),
      chk('title_present', title.length > 0, title.slice(0, 80)),
      chk('published_parseable', isFinite(Date.parse(published)), published),
      chk('updated_not_before_published', Date.parse(updated) >= Date.parse(published), updated),
      chk('primary_category_present', !!cat, cat && cat[1])
    ];
    return finish('arxiv', meta.url, meta.fetched_at, meta.payload_sha256, idm[1] + (idm[2] || ''), checks);
  }

  // OpenAlex works JSON: single work or {results:[work]}
  function verifyOpenAlex(payload, meta) {
    meta = meta || {};
    var w = payload && Array.isArray(payload.results) ? payload.results[0] : payload;
    if (!w || typeof w !== 'object')
      return abstain('openalex', meta.url, meta.fetched_at, meta.payload_sha256, 'missing_work');
    var idm = /openalex\.org\/(W\d+)$/.exec(String(w.id || ''));
    var oa = w.open_access || {};
    var checks = [
      chk('work_id_format', !!idm, w.id),
      chk('title_present', typeof w.title === 'string' && w.title.length > 0, String(w.title || '').slice(0, 80)),
      chk('publication_year_sane', Number.isInteger(w.publication_year) && w.publication_year >= 1900 && w.publication_year <= 2027, w.publication_year),
      chk('cited_by_nonnegative_int', Number.isInteger(w.cited_by_count) && w.cited_by_count >= 0, w.cited_by_count),
      chk('oa_consistency', typeof oa.is_oa === 'boolean' &&
        (oa.is_oa === (oa.oa_status !== 'closed' && oa.oa_status != null) || oa.is_oa === false),
        'is_oa=' + oa.is_oa + ' status=' + oa.oa_status)
    ];
    return finish('openalex', meta.url, meta.fetched_at, meta.payload_sha256, idm && idm[1], checks);
  }

  var VERIFIERS = { sec: verifySEC, sam: verifySAM, arxiv: verifyArxiv, openalex: verifyOpenAlex };
  function verify(source, payload, meta) {
    meta = meta || {};
    if (!VERIFIERS[source]) return abstain(source, meta.url, meta.fetched_at, meta.payload_sha256, 'unknown_source_fail_closed');
    if (meta.url && !isAllowlisted(meta.url))
      return abstain(source, meta.url, meta.fetched_at, meta.payload_sha256, 'url_not_allowlisted_fail_closed');
    return VERIFIERS[source](payload, meta);
  }
  var api = { verify: verify, isAllowlisted: isAllowlisted, ALLOWLIST: ALLOWLIST,
    SOURCES: SOURCES, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaLiveVerify = api;
})(typeof window !== 'undefined' ? window : globalThis);
