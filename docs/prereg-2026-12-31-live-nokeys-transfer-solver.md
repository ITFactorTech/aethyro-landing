# Preregistration Addendum — No-API-Key Continuation (2026-12-31)

Status: frozen before candidate code in this addendum. Terry direction
2026-12-31 19:30 EST: "just go with what you can right now without
api keys". SAM.gov and GitHub OAuth therefore stay honestly
unconfigured/ABSTAIN; nothing in this addendum needs or uses a key.
Parent prereg: docs/prereg-2026-12-31-live-realworld-transfer-lane.md
(sha256 604517abfece536fb24f6f3170aab7be1078c08e55ec6a1e62a5f74221987c6e).
Its bars and ceilings are unchanged; this addendum does not lower,
move, or reinterpret any bar after any result.

## A. Transfer solver candidate (prompt-only)

- Candidate: a deterministic solver that reads ONLY task prompt text
  (id/domain/prompt). It must not import the benchmark generator,
  must not read expected answers, and its CLI must refuse input that
  contains expected-answer fields (leak guard, fail closed).
- Domains: the same six preregistered transfer domains (calendar,
  FX+fee, recipe scaling, dice probability, map-scale speed,
  simple interest). Unrecognized, ambiguous, or out-of-range prompts
  => ABSTAIN, never a guess. Confident-wrong remains the
  wrong-PASS analogue.
- Scoring custody unchanged: Terry-held seed, context
  arena.transfer.unseen_domains:scoring-v1, commitment recorded
  before scoring, seed saved by Terry as exactly
  "arena transfer scoring seed", Mira receives commitment before
  and output JSON after, never the seed. Flow is three separated
  steps on Terry's machine: tasks (prompts only) -> solver
  (answers only) -> score.
- Bars unchanged: correct >= 90%, wrong <= 1%, abstain <= 5%,
  per domain AND overall, n=600.
- Disclosure ceiling (must accompany any result): the prompt
  templates of this benchmark were visible while authoring the
  solver, so even a custody-scored pass proves prompt-parsing +
  arithmetic/date competence on these six templated domains only.
  It is not general intelligence, not promotion, not a public
  claim. Paraphrase tests in this build are authored diagnostics,
  not held-out evidence.
- This build may run a burned dummy-seed rehearsal end to end
  (tasks -> solver -> score, wrong-seed rejection). Rehearsal
  numbers are not a claim and must be labelled burned.

## B. Expanded live records (no keys)

- Same allowlist, GET-only, quarantine, cited-receipt rules.
  Expand from 1 to 3 records per keyless source (SEC, arXiv,
  OpenAlex) = 9 live records, plus SAM ABSTAIN
  not_configured_api_key_required (no key, no fake PASS).
- Sequential fetches with a polite delay; HTTP errors (incl. 429)
  are recorded as ABSTAIN with reason, never retried into a PASS
  by changing the check. FAIL receipts are preserved as FAIL.
- PASS ceiling unchanged: stated structural checks at fetch time
  only; not truth in the world, not general intelligence.

## C. Organic intake UI

- Hub page shows expanded live summary, solver-candidate status
  (built, custody scoring not run), and the organic commit-then-
  reveal steps. organic_new stays exactly what the ledger says.
  No invented submissions, no public claim, hub stays noindex.

## Guardrails

No sealed/test/spent-set tuning. No bar-lowering. Receipts on FAIL
and PASS. live_write=false, public_claim=false, promotion none.
Money/keys/OAuth/public launch remain Terry-gated taps. Retention
checkpoints never block this work.
