# Receipt — Arena Organic Intake Activation (Terry-real-problem lane, local draft)

Prereg: `docs/arena-organic-activation-prereg-2026-12-30.md`
(sha256 `4d51f73afe1578e56e6e33035e6ffcf1b84db73483a3396f7b93b2d7ed98bb04`,
frozen 2026-12-30T14:26:16-05:00 before build).
Branch: `draft/arena-v1`, local only. No public surface, no merge, no
deploy, no promotion, no live write. **No real submission was processed
by this arm: shipped `organic_new = 0`.**

## Built

- `app/arena-organic-activation.js`
  (sha256 `67ef86f4bf654f7a30a194c10f8ba3f7e5534c8a3ced10868542b6e8469bafb9`)
  — commit/reveal builders, fail-closed payload+commitment validation,
  hash-only hash-chained ledger, `processSubmission` (the only path that
  can increment `organic_new`), tombstone, export throws. Screening and
  shape hashing reused from `app/arena-organic-intake.js` (unchanged).
- `app/arena-organic-submit.html`
  (sha256 `80ad3b449cd96a1bca7fd581ac2fc1d8bc4b94bfbb28ebfbbae1e1bedee46ac2`)
  — noindex local form: attestation + consent, Step 1 hash-only
  commitment (local random nonce), Step 2 payload locked until Terry
  confirms Mira recorded the commitment; field edits invalidate the
  commitment. No network, no storage, no checker, no verdict shown.
- `scripts/arena-organic-process.mjs`
  (sha256 `8fb0c96cc64bdc554897d0b555dba44d092c9acab30d23a7f1b41ee027114ed9`)
  — processor CLI; checker of record `app/arena-cap41.js` chain head;
  `--fixture` cannot write a ledger; `--tombstone <hash>` deletion;
  exit 0 processed, 2 rejected/duplicate.
- `app/arena-organic-ledger.json`
  (sha256 `3ce9e4c09c600e184138e2ce9ea7ebdcbf2882bb914256e2b593cd46ffb06063`)
  — empty ledger, `organic_new: 0`, `deficit_candidates: 0`, ceiling
  stamped in-file.
- `scripts/arena-organic-submit-tool.mjs` — inlines intake+activation
  into the standalone Terry tool (`--check` byte-identity).
- `scripts/arena-organic-activation-test.mjs` — **52 pass, 0 fail**.
  Quarantine suite re-run: **68 pass, 0 fail** (unchanged module).
- Terry-facing (in `~/workspace/your_files/`):
  `aethyro-arena-organic-intake-terry-instructions-2026-12-30.md`
  (sha256 `3890629227cf50207f9581dbdfb960b3fa7ca5359ae9c060b62a9951d839f7cf`)
  and standalone offline tool
  `aethyro-arena-organic-submit-tool-2026-12-30.html`
  (sha256 `c2b434236230099adf7af1268f9cc7e1136378c382cf4d2882d964d78304437f`,
  inlined module hashes embedded + test-verified).

## Counting rules, as tested

- ABSTAIN (free problem) → processed, deficit candidate only,
  `organic_new` 0→1. ANSWER/REJECT (claim line) → processed, counts
  intake, not deficit. `checked_text` labels claim_line vs problem so
  parse-coverage ABSTAINs are distinguishable in review.
- Zero increment: exact duplicate, shape (numeric-variant) duplicate,
  commitment hash mismatch, uncommitted reveal (no recorded received
  timestamp), ordering violations both directions, PII/secret/injection
  screening rejects (raw text absent from ledger), missing attestation,
  non-Terry origin, public-display consent, unknown fields, checker
  unavailable/throwing/garbage verdict, invalid ledger.
- Synthetic fixture: mechanism runs (`fixture_processed`), never counts,
  ledger untouched; fixture mode refuses `terry_real` origin; CLI
  fixture cannot write a ledger.
- Tombstone: `organic_new` drops, `organic_new_processed_total` keeps
  history; double tombstone refused. Ledger tamper and count-lie both
  detected; processing into an invalid ledger refused.
- CLI end-to-end on a temp ledger: processed ABSTAIN candidate,
  replay duplicate exit 2 with count unchanged, problem text absent
  from ledger. Shipped ledger asserted `organic_new=0`, 0 entries.

## Wall, as tested

No direct learning (training/evaluation/promotion exports throw,
promotion ineligible always, every entry burned + counts toward no n +
all authority flags false, verified in `verifyLedger`). ABSTAIN ⇒
`deficit_candidate_only`, human review required,
`establishes_baseline_lacked=false`. Form contains no
fetch/XHR/storage/checker (test-asserted); standalone tool has no
external script tags.

## Honest limits

- Provenance is Terry attestation only; authorship/realness are not
  independently verifiable. Timestamps are recorded, not cryptographic
  time proof. The commit-before-reveal order is procedural: it holds
  only if Terry actually sends the commitment and waits for confirmation
  before revealing (the form enforces the local half; chat records the
  rest).
- Terry is a single source: no cluster claim is possible in this lane;
  one ABSTAIN is one review candidate, never evidence.
- Free-text ABSTAIN may reflect parse coverage, not capability; the
  optional claim line exists to separate the two, and review decides.
- `organic_new` is a diagnostic intake count only. It remains 0 until
  Terry completes a real commit → confirm → reveal → process cycle.
  Public intake/display, family selection from a candidate, and any
  promotion are separate taps, none taken here.
- The submit form is not yet linked from `arena-index` (index regen is
  a separate arm); Terry's entry point is the standalone tool +
  instructions above.
