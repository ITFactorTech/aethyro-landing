# Prereg — Arena Organic Intake Activation (Terry-real-problem lane, local draft)

Frozen: 2026-12-30T14:26:16-05:00, before building. Branch: `draft/arena-v1`.
Scope: local draft only. No public surface, no merge, no deploy, no
promotion, no live write (`live_write=false` everywhere), no real
submission processed by this arm. Builds on the quarantine module
`app/arena-organic-intake.js` (68/68 tests re-verified before this prereg)
and the 2026-12-29 organic-task intake design. Phase 0 frozen §§1–21
governs; where this conflicts, Phase 0 wins.

## Question

Can Terry submit his own real problems through a local flow such that
(a) each problem is hash-committed before the system (checker, Mira, any
agent) sees its content, (b) screening is fail-closed sanitized,
(c) an ABSTAIN from the checker of record becomes a deficit *candidate*
only, and (d) `organic_new` counts honestly — incrementing only when a
real, attested, prior-committed, screened, non-duplicate submission is
actually processed, and never for fixtures, tests, or synthetic data?

## Flow fixed in advance

1. **Commit (Terry, local, offline).** Terry fills the local form
   (problem, claimed answer, optional context, optional one-line
   checkable claim). The form generates a random nonce locally and
   computes `sha256(canonical({problem, claimed_answer, context,
   claim_line, nonce}))`. Step 1 output is a commitment file containing
   **only** the hash, schema, and creation timestamp — no problem text.
   Terry sends that commitment to Mira first; Mira records the received
   timestamp. The form never runs or shows any checker verdict (no
   probing/iterating toward ABSTAIN).
2. **Reveal (Terry).** Only after the commitment is recorded does Terry
   send the payload file (the fields + nonce + attestation). Mira/the
   processor has not seen content before this point by construction of
   the procedure; timestamps are recorded/attested, not cryptographic
   time proof, and are labelled as such.
3. **Process (local script).** The processor verifies, fail-closed and
   in this order: payload schema → attestation (`origin=terry_real`,
   real-problem attestation, research-quarantine consent, no public
   display) → commitment hash recomputes exactly → ordering
   (commitment created ≤ commitment received < processed) → quarantine
   screening (PII/secret/injection/encoded, reused from
   `arena-organic-intake.js`; suspect input rejected, raw form never
   stored or echoed) → duplicate check against prior ledger entries
   (exact commitment / same shape hash) → checker of record
   (`app/arena-cap41.js` chain head) on the claim line if present, else
   on the problem text.
4. **Ledger (hash-only).** Each processed submission appends one
   hash-chained entry: commitment hash, shape hash, verdict, checker
   kind, deficit-candidate flag, timestamps, authority flags all false.
   Problem text never enters the ledger or the processing receipt.
   Terry's payload copy is the only text copy; deficit review re-derives
   from it under his control.

## Counting rules for `organic_new` (the honest part)

- `organic_new` = number of distinct commitment hashes in the ledger
  with status `processed`, attested Terry-real, prior commitment
  verified with recorded received-timestamp, screening passed,
  non-duplicate, and not tombstoned. `organic_new_processed_total`
  additionally keeps tombstoned entries visible; history is never
  rewritten.
- ANSWER, REJECT, and ABSTAIN all count toward `organic_new` (it is an
  intake count, not a deficit count). `deficit_candidates` is reported
  separately and only ABSTAIN increments it.
- Zero increment, always: rejected (screening/schema/attestation),
  duplicate (exact or shape), uncommitted reveal (no prior recorded
  commitment, hash mismatch, or ordering violation), synthetic/fixture/
  test submissions (processor refuses them for the real ledger;
  `--fixture` mode cannot write the real ledger and stamps
  `counts_toward_organic_new=false`), and anything Mira or an agent
  authored. This arm itself processes no real submission, so
  `organic_new` must read **0** in the shipped ledger.
- `organic_new` is a diagnostic intake metric only: it counts toward no
  evaluation n, establishes no baseline, and licenses no claim.
- Provenance ceiling: "Terry-real" rests on Terry's attestation. The
  system cannot independently prove authorship or realness; every
  receipt says `provenance: terry_attestation_only`.

## Deficit-only / no-direct-learning wall

- ABSTAIN ⇒ `deficit_candidate_only=true`, `requires_human_review=true`,
  `establishes_baseline_lacked=false`. An ABSTAIN on free text may be a
  parse-coverage gap rather than a capability gap; the receipt labels
  which text was checked (`claim_line` vs `problem`) so review can tell.
- ANSWER/REJECT ⇒ not a deficit candidate (system already decides that
  shape); still burned, still no learning.
- Every submitted set is burned for promotion unconditionally;
  training/evaluation/promotion exports throw. Submissions never train,
  tune, set thresholds, or enter evaluation/transfer/retention sets.
  At most, after human review, a candidate justifies *selecting* a
  family for a separate preregistered experiment on custodied fresh
  sets that resemble no submission.
- Single-source honesty: Terry is one source, so the quarantine
  module's 3-distinct-source cluster rule does not apply to this lane
  and must not be claimed. One ABSTAIN = one candidate for review,
  never a cluster, never evidence.
- Deletion: tombstone marks the ledger entry, `organic_new` drops,
  hash-only entry remains as receipt.

## Pass bar

Test suite passes covering: commitment/reveal happy path per verdict
(ANSWER/REJECT/ABSTAIN), hash mismatch, missing/late commitment,
ordering violation, PII/secret/injection rejection with raw text absent
from ledger+receipt, duplicate exact/shape zero-increment, synthetic
fixture zero-increment and real-ledger refusal, attestation/consent
refusals, tombstone counting, ledger chain tamper detection, export
throws, form has no network/storage/checker, shipped ledger
`organic_new=0`. Quarantine suite still 68/68. Anything else is FAIL,
receipts kept.
