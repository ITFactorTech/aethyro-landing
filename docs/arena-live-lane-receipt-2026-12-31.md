# Live Real-World + Transfer Lane — Receipt (2026-12-31)

Prereg (before candidate code):
`docs/prereg-2026-12-31-live-realworld-transfer-lane.md`
sha256 `604517abfece536fb24f6f3170aab7be1078c08e55ec6a1e62a5f74221987c6e`

## Built

- `app/arena-live-verify.js` — quarantine verification engine for
  SEC / SAM / arXiv / OpenAlex. Allowlisted hosts, fail-closed ABSTAIN,
  cited receipts (URL, fetched-at, payload SHA-256, record id, checks).
- `scripts/arena-live-fetch.mjs` — read-only GET fetcher, size cap,
  timeout, no redirects off-allowlist, SAM key from env only.
- `app/arena-live-verify-receipt.json` — recorded live run (below).
- `app/arena-transfer-bench.js` + `scripts/arena-transfer-bench.mjs` —
  600-task unseen-domain benchmark (6 domains × 100), preregistered
  bars, Terry-held seed custody CLI (tasks/score/baseline).
- `app/arena-live-lane.html` — noindex hub: live receipts, organic
  intake link, transfer status, honest zeros.
- `scripts/arena-live-lane-test.mjs` — 29/29 pass.

## Live run (real records, 2026-12-31 ~18:57 EST)

- SEC EDGAR Apple CIK0000320193, latest filing
  0001140361-26-049908 (Form 4, 2026-12-30): **PASS**
- arXiv 1706.03762v7 "Attention Is All You Need": **PASS**
- OpenAlex W2626778328 (same work, cited_by_count live): **PASS**
  (search endpoint returned HTTP 429 from this IP; direct work
  endpoint used instead — disclosed, ABSTAIN was recorded first)
- SAM.gov: **ABSTAIN not_configured_api_key_required** — needs
  Terry-gated API key; no fake PASS.

First SEC run FAILed on an engine bug: accession prefix is the filer
CIK, which legitimately differs from subject CIK on Form 4. Check
corrected to filer-CIK format, regression test added, FAIL receipt
preserved in this doc. Prereg did not specify that check; no bar was
lowered after a capability result (this is record-structure checking).

## Transfer baseline (burned dummy seed, not a claim)

Promo Ultimate checker on 600 unseen-domain prompts: **ABSTAIN 600/600**,
as preregistered. Wrong seed rejected exit 1, no output. Scoring a
real solver awaits Terry-held seed custody; no score claimed.

## Honest state

organic_new = 0 until Terry submits a real hash-committed problem.
This lane proves live-record checking works and the transfer
instrument exists. It does not prove general intelligence, live-data
truth, or promotion. Next: SAM key tap, GitHub OAuth registration tap,
first organic problem, first transfer scoring run.
