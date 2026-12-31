# Preregistration — Arena Promo Ultimate (elites assembled) 2026-12-31
Written before candidate code. Terry: real material from web, elites of all promos.
$0, no LLM/network in candidate/scorer, live_write=false, no sealed/test training.

## Sources (quarantine, cited, schema only)
Real-world families are schema-grounded in public API docs fetched 2026-12-31,
hash-recorded in app/arena-promo-ultimate-sources.json. Values in tasks are
seed-generated synthetic instances of those schemas — NOT live records, no
scraped personal data, no claim about any real company/paper/opportunity.
- SEC EDGAR APIs https://www.sec.gov/search-filings/edgar-application-programming-interfaces
  (CIK 10-digit, companyfacts XBRL, accession/filing history)
- SAM.gov Get Opportunities https://open.gsa.gov/api/get-opportunities-public-api/
  (noticeId, NAICS, postedDate/responseDeadLine, set-aside codes) via GSA FSD index
- arXiv API https://info.arxiv.org/help/api/user-manual.html
  (id YYMM.NNNNN, categories, published/updated Atom fields)
- OpenAlex API https://help.openalex.org/api/
  (works W-id, publication_year, cited_by_count, open_access.is_oa, CC0)

## Family arena.promo_ultimate.elites_real_schema
Text: `ULTIMATE[SEC ...; SAM ...; ARXIV ...; OPENALEX ...] AND <Promo6 bundle>`
10 subclaims: 4 real-schema + Promo6 nested grouped bundle (which itself
contains Promo3 induction x2 + 4 routed caps, delegating down Promo5/4/3/2/1
lineage). Consistent iff all 4 real-schema claims internally consistent AND
Promo6 bundle consistent. 50/50 consistent/inconsistent; fault plan sampled
(real-schema fault, bundle fault, or both). T1 transfer: verbal labels.
Real-schema checks (deterministic):
- SEC: CIK ^\d{10}$, accession ^\d{10}-\d{2}-\d{6}$ with CIK prefix match,
  revenue growth % recomputed from prior/current (0.1pp tolerance).
- SAM: NAICS ^\d{6}$, set-aside in {SBA,8A,WOSB,EDWOSB,SDVOSBC,NONE},
  deadline-posted days recomputed, deadline after posted.
- arXiv: id ^\d{4}\.\d{5}$, YYMM month 01-12, category in known set,
  updated>=published, version >=1.
- OpenAlex: W\d+, year 1900-2027, cited>=0, is_oa true iff oa_status != closed.

## Systems/gates/custody
Baseline Promo6 (ULTIMATE prefix -> abstain). Candidate arena-promo-ultimate.js
Kleene AND, fail-closed malformed, delegates non-ULTIMATE to Promo6.
Arms baseline/candidate 400 T0, transfer 200 T1, retention-immediate 200;
retention 24h/7d/30d fresh seed, never blocks work. T_cap Phase0 no averaging,
wrong_pass n=200 inconclusive-descriptive. Budget 1200, repeats 0.
Seed Terry-held, save **arena promo ultimate scoring seed**, context
arena.promo_ultimate.elites_real_schema:scoring-v1, env ARENA_PROMO_ULTIMATE_SEED.
Dummy rehearsal burned disclosed.
Ceiling: bounded deterministic schema+routing family, synthetic instances of
real schemas, not live-data verification, not general intelligence/public claim.
