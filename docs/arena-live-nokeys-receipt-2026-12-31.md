# No-API-Key Continuation — Receipt (2026-12-31)

Terry direction 2026-12-31 19:30 EST: go with what can be done
without API keys. Prereg addendum (before candidate code):
`docs/prereg-2026-12-31-live-nokeys-transfer-solver.md`
sha256 `ad1eade496e78ca34953525c12fb3e2cb29dd1011f67f603074fcfdc87a68227`

## Built

- `app/arena-transfer-solver.js` + `scripts/arena-transfer-solver.mjs`
  — prompt-only solver candidate for the six transfer domains.
  Reads prompt text only, imports no generator, CLI refuses input
  containing expected answers (leak guard), ABSTAIN on unknown /
  ambiguous / impossible prompts instead of guessing.
- `scripts/arena-transfer-solver-test.mjs` — 21/21 pass, incl.
  hand-computed per-domain cases, paraphrase diagnostics (authored,
  not evidence), ABSTAIN honesty, leak guard.
- Custody package + seed tool delivered to Terry: seed saved as
  exactly "arena transfer scoring seed", context
  arena.transfer.unseen_domains:scoring-v1, three separated steps
  tasks -> solver -> score. Custody scoring NOT run yet.
- `scripts/arena-live-fetch.mjs` expanded: 3 records each SEC /
  arXiv / OpenAlex (no keys), SAM ABSTAIN not_configured.
- `app/arena-live-lane.html` hub: expanded live summary by source,
  organic commit/reveal/screen steps, solver status honest.
- `scripts/arena-live-lane-test.mjs` — 33/33 pass.

## Live run (real records, 2026-12-31 ~19:32 EST)

9 PASS / 0 FAIL / 1 ABSTAIN of 10:
- SEC: Apple CIK0000320193, Microsoft CIK0000789019,
  Amazon CIK0001018724 — latest filings PASS.
- arXiv: 1706.03762v7, 2005.14165v4, 1512.03385v1 — PASS.
- OpenAlex: W2626778328, W2194775991 (ResNet DOI),
  W2963341956 (BERT DOI) — PASS.
- SAM.gov: ABSTAIN not_configured_api_key_required (no key).
Receipt JSON with URL + fetched-at + payload SHA-256 per record:
`app/arena-live-verify-receipt.json`.

## Burned rehearsal (not a claim)

Extracted custody package, dummy seed: manifest 7/7 OK,
tasks -> solver -> score = 600/600 correct, wrong 0, abstain 0,
all bars pass; wrong seed rejected exit 1, 0-byte output.
Ceiling: prompt templates were visible while authoring the solver,
so even a custody pass proves templated six-domain prompt parsing
only — not general intelligence, not promotion, no public claim.

## Honest state

organic_new = 0 until Terry submits a real hash-committed problem.
Full node suite 221/221. Next: Terry transfer commitment, first
organic problem; SAM key / GitHub OAuth only if Terry chooses.
