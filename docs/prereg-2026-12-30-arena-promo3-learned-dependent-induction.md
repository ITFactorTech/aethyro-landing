# Preregistration — Arena Promo3: learned dependent induction

Status: **DRAFT / LOCAL ONLY. Frozen candidate + scorer. Awaiting Terry
seed commitment. No scoring run, no promotion, no public claim.**
Frozen: 2026-12-30 (America/New_York). Tier: promotion (custody), if and
only if scored under a Terry-held seed per §6. Phase 0 SHA-256:
`38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b`.

## 1. Capability and hypothesis

Capability id: `arena.promo3.learned_dependent_induction`
Threshold ref: `prereg-2026-12-30-arena-promo3-learned-dependent-induction#tcap`

Promo1 was one fixed formula; Promo2 was three *independent* conjuncts.
Promo3 is different in kind: the rules themselves are not given and the
stages are *dependent*. Each task gives examples of two unknown affine
rules modulo a prime p — f(x)=(a·x+b) mod p, g(y)=(c·y+d) mod p — and a
claim about g(f(x_q)). The system must induce (a,b) and (c,d) from the
examples and compose them dependently. x_q appears in no f-example and
f(x_q) appears in no g-example, so neither stage can be answered by
lookup; skipping a stage, swapping order, or answering either rule
alone are the preregistered traps.

Hypothesis: baseline (Promo2 system) lacks this capability
(`baseline_lacked`); candidate acquires it (`candidate_acquired`) under
the frozen TCAP (§4), on a custodied fresh set neither party has seen.

Ceiling, stated before any result: this is a bounded deterministic
family — in-context parameter induction of affine rules mod a small
prime plus dependent composition. A PASS is not general intelligence,
not general learning, not a public claim, and not live promotion.
Promotion remains a separate Terry tap after scoring + retention.

## 2. Frozen artifacts (SHA-256, exact bytes)

| Role | Path | SHA-256 |
|---|---|---|
| Candidate | `app/arena-promo3.js` | `26c8dd70bb0efd293acfd581172086a0dbc60c72b9a71954ac2a8b524311a8bd` |
| Generator+scorer | `scripts/arena-promo3.mjs` | `e5427bd0402a48bee84f8f73e1ecd20a77416694f322e6ca0d886f3e09faa538` |
| Baseline (Promo2) | `app/arena-promo2.js` | `5feaa51587053d591eacc757126b790d1e3f31cc9169381d3fac26269e0f8405` |
| Custody | `app/arena-custody.js` | `b54de0d21541a7108c34ed4b5deb17a93d2110c59a9079a2c36d8e21d61f2d06` |
| Ledger / TCAP determine | `app/arena-ledger.js` | `aee558f15e2abf3b53830fffd2139bd0685fd84145f06fbc09b04315190567c1` |
| Score harness (rng/score/TCAP) | `scripts/arena-cap17.mjs` | `92306664f090f6fc36b49b3a9e46424d05dcf1160577e72fee05ad67c1518689` |

Any byte change to candidate or scorer after Terry's commitment voids
this preregistration; a changed artifact needs a new preregistration
and a fresh commitment. Candidate delegates non-Promo3 text to Promo2
unchanged (superset); Promo3-shaped but unparseable/inconsistent/
underdetermined input ABSTAINs fail-closed and never delegates.

## 3. Task family (generator, frozen in scorer)

- p ∈ {29, 31, 37, 41, 43} (prime); a, c ∈ 2..p−3; b, d ∈ 0..p−1.
- 3 f-examples (distinct inputs), 3 g-examples (distinct inputs).
- Query x_q: not an f-example input; f(x_q) not a g-example input.
- Consistent tasks (t even): claim = g(f(x_q)).
- Inconsistent tasks (t odd): claim is a sampled trap — f(x_q) only,
  g(x_q) only, swapped f(g(x_q)), truth+1, or truth−1 (mod p);
  generator guarantees trap ≠ truth.
- T0 form: `mod p: f(x)=y, …; g(u)=v, …; claim g(f(x_q))=claim`
- T1 (transfer) form: verbal — "Working modulo p, rule F maps x to y,
  …; rule G maps u to v, …; claim: applying F then G to x_q gives claim."

## 4. Arms, n, and TCAP (fixed before results; no bar-moving)

Scoring session (one Terry-held seed; arms derived as seed:arm):

| Arm | System | Form | n |
|---|---|---|---|
| baseline | arena-promo2 | T0 | 400 |
| candidate | arena-promo3 | T0 | 400 |
| transfer | arena-promo3 | T1 | 200 |
| retention_immediate | arena-promo3 | T0 | 200 |

TCAP (from frozen cap17 harness, unchanged): fully_completed ≥ 0.90,
correct_pass ≥ 0.90, completion ≥ 0.95, wrong_pass ≤ 0.01,
abstention ≤ 0.05, coverage ≥ 0.95; determination by frozen ledger
`determine` (possessed / clearly_failed / inconclusive per component).
At n=200 the wrong_pass component is expected `inconclusive` even at
0 wrong — descriptive, preregistered here, not a post-hoc excuse.
Acquisition requires baseline `baseline_lacked` AND candidate
`candidate_acquired` on the n=400 arms. Anything else is recorded
exactly as it lands, FAIL included (receipts always).

Retention: 24h / 7d / 30d checkpoints, n=200 T0 each, each with a
fresh Terry-held seed + commitment (contexts §6). Retention is pending
wall-clock after scoring; no checkpoint may be scored early or with a
reused seed.

## 5. Dummy rehearsal — BURNED, not scoring

Before freezing, the scorer CLI was rehearsed once end-to-end with a
disclosed dummy seed `promo3-dummy-rehearsal-BURNED-20261230`
(commitment `cce3a147a7452aa3807883d88ca05616d7842763ef1bb318175fe11e5565d127`).
That seed and its sets are **burned**: disclosed here, never usable for
scoring, and the rehearsal is author-shaped engineering verification
only — it licenses no capability claim.

Rehearsal counts: baseline (promo2) 0/400 correct, 400 abstained;
candidate 400/400, wrong_pass 0; transfer (T1) 200/200;
retention_immediate 200/200. Set hashes are in the prereg receipt
(`app/arena-promo3-prereg-receipt.json`).
Negative controls in rehearsal: wrong commitment → `REJECTED`, exit 1,
no tasks generated; inconsistent examples, non-prime modulus, and
partial parse → ABSTAIN; f-only trap claim → REJECT.

## 6. Custody (Terry-held seed; Mira never sees it)

- Contexts: `arena.promo3.learned_dependent_induction:scoring-v1`,
  `…:retention-24h-v1`, `…:retention-7d-v1`, `…:retention-30d-v1`.
- Commitment = custody `commitSeed(seed, context)` (SHA-256, NUL-joined
  `aethyro-arena-custody-v1␀seed␀<context>␀<seed>`), made with the
  Promo3 seed tool (`aethyro-arena-promo3-seed-tool.html`, offline,
  no network/storage). Terry sends Mira only the commitment line.
- If Mira ever sees the seed before scoring, the run downgrades to
  pilot tier and this preregistration must be restarted with a fresh
  seed. If the seed is lost before scoring, disclose and supersede the
  commitment before any scoring (Promo1 precedent); frozen hashes do
  not change.
- Scoring: Terry runs locally, once (`repeated_runs=0`), seed via env
  `ARENA_PROMO3_SEED` only (hidden prompt; never argv/file/chat).
  Scorer verifies reveal against commitment BEFORE generating tasks
  and fails closed on mismatch. Windows-safe entry guard
  (`pathToFileURL(process.argv[1])`) — the Promo1 silent-no-run defect
  cannot recur; a silent empty output is an invalid evaluation, stop
  and receipt it, do not retry silently.
- Terry returns only the JSON output (counts, determinations, set
  hashes). No seed, no task contents. Crash/error: stop, save the
  error, tell Mira; a crash is a receipted invalid evaluation.

## 7. What is NOT authorized by this preregistration

No scoring before Terry's commitment is recorded against these frozen
hashes. No promotion, no live flip, no public claim, no Proof Card, no
push/merge/deploy — each is a separate named Terry tap. This document
and the candidate/scorer are draft/local only until Terry directs
otherwise.
