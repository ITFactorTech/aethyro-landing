# Preregistration — Arena Promo4: routed composed bundle (freeze addendum)

Status: **DRAFT / LOCAL ONLY. Frozen candidate + scorer. Awaiting Terry
seed commitment. No scoring run (`scoring_run=false`), no promotion,
no public claim, no push/merge/deploy.** Terry approved building this
preregistration 2026-12-30. The design preregistration was written
before candidate code:
`prereg-2026-12-30-arena-promo4-routed-composed-bundle.md` in
hidden_files, SHA-256
`dfd473f590fcc945cc62f7986b013e218364f7e526cd0384bcdc4285b589143e`.
This addendum freezes exact artifact hashes and records the burned
dummy rehearsal; it changes no design element. Phase 0 SHA-256:
`38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b`.

## 1. Capability and hypothesis

Capability id: `arena.promo4.routed_composed_bundle`
Threshold ref: `prereg-2026-12-30-arena-promo4-routed-composed-bundle#tcap`

Exactly 4 subclaims joined by ` AND `: exactly 1 Promo3
learned-dependent-induction subclaim + 3 subclaims from distinct
families of the 8 distant post-cap17 families used by Promo2 (cap18,
cap21, cap22, cap33, cap36, cap38, cap39, cap41); subset, order, and
induction position sampled per task. The candidate routes each
subclaim through its embedded registry (cap1–cap41, compose1–compose5,
Promo3; decider = own-kind ANSWER/REJECT), applies router rule v2
(0 deciders ABSTAIN, 1 decider decides, >1 deciders ABSTAIN +
conflict, always), and aggregates fail-closed (ANSWER iff all
ANSWER; REJECT iff ≥1 REJECT and none ABSTAIN; else ABSTAIN; never
majority). Baseline is the Promo3 system, which cannot decide a
4-bundle containing an induction conjunct.

Hypothesis: baseline `baseline_lacked`; candidate
`candidate_acquired` under the frozen TCAP (§4), on a custodied fresh
set neither party has seen. Ceiling: bounded deterministic routing +
conjunction over already-verified subclaim families plus Promo3
induction. A PASS is not general intelligence, not general routing
over open text, not a public claim, and not live promotion or a
router swap. Promotion remains a separate Terry tap after scoring +
retention.

## 2. Frozen artifacts (SHA-256, exact bytes)

| Role | Path | SHA-256 |
|---|---|---|
| Candidate | `app/arena-promo4.js` | `3d690d1286464490b8ee8243a81ce45cb83bbd16ca6c8f3ec9c229c2a6d2edca` |
| Generator+scorer | `scripts/arena-promo4.mjs` | `f54b94b83d3f433260201dc83aa2365f86538fc3a35aacc1d4e5bd54c5abe5b8` |
| Tests | `scripts/arena-promo4-test.mjs` | `75e865ca3df3abba551747afbcce9830ef13465f415bf8e347d5776dc3fc82ab` |
| Baseline (Promo3) | `app/arena-promo3.js` | `26c8dd70bb0efd293acfd581172086a0dbc60c72b9a71954ac2a8b524311a8bd` |
| Promo2 delegate | `app/arena-promo2.js` | `5feaa51587053d591eacc757126b790d1e3f31cc9169381d3fac26269e0f8405` |
| Custody | `app/arena-custody.js` | `b54de0d21541a7108c34ed4b5deb17a93d2110c59a9079a2c36d8e21d61f2d06` |
| Ledger / TCAP determine | `app/arena-ledger.js` | `aee558f15e2abf3b53830fffd2139bd0685fd84145f06fbc09b04315190567c1` |
| Score harness (rng/score/TCAP) | `scripts/arena-cap17.mjs` | `92306664f090f6fc36b49b3a9e46424d05dcf1160577e72fee05ad67c1518689` |
| Induction generator | `scripts/arena-promo3.mjs` | `e5427bd0402a48bee84f8f73e1ecd20a77416694f322e6ca0d886f3e09faa538` |
| Router registry (kind ownership source) | `scripts/arena-router-registry.json` | `c51c174b61528a300d8a9f49715fed326ed82fe08a024110ef38d0c8af9f617d` |

Transitive routed/delegated module freeze: 49 files (`app/arena-core.js`,
`app/arena-cap1..41.js`, `app/arena-compose.js`,
`app/arena-compose2..5.js`, `app/arena-promo2.js`,
`app/arena-promo3.js`), sorted `sha256sum` manifest SHA-256
`1a70a61d7af9d4169c6fcb512b5bac57999a44d947267639d8fb328c2352e410`.
Subclaim generator hashes are in `app/arena-promo4-prereg-receipt.json`.

Any byte change to candidate or scorer after Terry's commitment voids
this preregistration; a changed artifact needs a new preregistration
and a fresh commitment. Candidate delegates non-bundle text to Promo3
unchanged (superset); bundle-shaped text with other than exactly 4
parts ABSTAINs fail-closed and never delegates.

## 3. Task family (generator, frozen in scorer)

- Consistent tasks (t even): all 4 subclaims consistent.
- Inconsistent tasks (t odd): 1 faulty subclaim (50%), 2 (30%), or 3
  (20%) at sampled positions, never 4; faults are the frozen
  subclaim generators' domain traps.
- T0 symbolic forms; T1 (transfer) verbal forms for every subclaim.
- Deterministic pool-pick subclaim draw, as in Promo2; a subclaim
  containing ` AND ` is a generator error.

## 4. Arms, n, and TCAP (fixed before results; no bar-moving)

| Arm | System | Form | n |
|---|---|---|---|
| baseline | arena-promo3 | T0 | 400 |
| candidate | arena-promo4 | T0 | 400 |
| transfer | arena-promo4 | T1 | 200 |
| retention_immediate | arena-promo4 | T0 | 200 |

TCAP (frozen cap17 harness, unchanged): fully_completed ≥ 0.90,
correct_pass ≥ 0.90, completion ≥ 0.95, wrong_pass ≤ 0.01,
abstention ≤ 0.05, coverage ≥ 0.95; determination by frozen ledger
`determine`. At n=200 the wrong_pass component is expected
`inconclusive` even at 0 wrong — descriptive, preregistered.
Acquisition requires baseline `baseline_lacked` AND candidate
`candidate_acquired` on the n=400 arms. Anything else is recorded
exactly as it lands, FAIL included (receipts always).

Retention: 24h / 7d / 30d, n=200 T0 each, fresh Terry-held seed +
commitment each; wall-clock pending after scoring, never early,
never a reused seed.

## 5. Dummy rehearsal — BURNED, not scoring

Scorer CLI rehearsed once end-to-end with disclosed dummy seed
`promo4-dummy-rehearsal-BURNED-20261230` (commitment
`6ab03cd51859d4ed9f7764d38505c3fcccc144a3d1cbe562c82fb0aade8c665d`).
That seed and its sets are **burned**: never usable for scoring;
author-shaped engineering verification only, no capability claim.

Rehearsal counts: baseline (Promo3) 0/400 correct, 400 abstained,
`baseline_lacked`; candidate 400/400, wrong_pass 0,
`candidate_acquired`; transfer (T1) 200/200; retention_immediate
200/200. Set hashes are in the prereg receipt
(`app/arena-promo4-prereg-receipt.json`). Tests
(`scripts/arena-promo4-test.mjs`): 44/44 PASS, including negative
controls — wrong commitment → `REJECTED` exit 1, no tasks generated;
missing seed → exit 1; multi-match subclaim (cap13+cap26) → ABSTAIN
with conflict; zero-decider → ABSTAIN; wrong part count → ABSTAIN;
3 ANSWER + 1 REJECT → REJECT; 3 ANSWER + 1 ABSTAIN → ABSTAIN;
registry kind ownership matches the frozen router registry for all
46 cap/compose families. Seed-tool commitment formula verified
against custody code on the burned dummy seed.

## 6. Custody (Terry-held seed; Mira never sees it)

- Contexts: `arena.promo4.routed_composed_bundle:scoring-v1`,
  `…:retention-24h-v1`, `…:retention-7d-v1`, `…:retention-30d-v1`.
- Commitment = custody `commitSeed(seed, context)`, made with the
  Promo4 seed tool (`aethyro-arena-promo4-seed-tool.html` in
  `~/workspace/your_files/`, offline, no network/storage). Terry
  sends Mira only the commitment line.
- If Mira ever sees the seed before scoring, the run downgrades to
  pilot tier and this preregistration must be restarted with a fresh
  seed. If the seed is lost before scoring, disclose and supersede
  the commitment before any scoring (Promo1 precedent); frozen hashes
  do not change.
- Scoring: Terry runs locally, once (`repeated_runs=0`), seed via env
  `ARENA_PROMO4_SEED` only (hidden prompt; never argv/file/chat).
  Scorer verifies reveal against commitment BEFORE generating tasks
  and fails closed on mismatch. Windows-safe entry guard
  (`pathToFileURL(process.argv[1])`); a silent empty output is an
  invalid evaluation — stop and receipt it, do not retry silently.
- Terry returns only the JSON output (counts, determinations, set
  hashes). No seed, no task contents. Crash/error: stop, save the
  error, tell Mira; a crash is a receipted invalid evaluation.

## 7. What is NOT authorized by this preregistration

No scoring before Terry's commitment is recorded against these frozen
hashes. No promotion, no live flip, no router swap, no public claim,
no Proof Card, no push/merge/deploy — each is a separate named Terry
tap. Draft/local only until Terry directs otherwise.
