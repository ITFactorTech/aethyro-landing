# Preregistration — Organic intake complete + first-problem tool (2026-12-31)

Frozen before code. Terry tap 2026-12-31 20:39 EST: "Build real organic
problem intake + first problem". No API keys. Merge/deploy authorized by
parent task; promotion/public claim NOT authorized.

## Existing state (verified, not rebuilt)
- Commit-then-reveal submit page `app/arena-organic-submit.html`, intake
  quarantine/screening `app/arena-organic-intake.js` (68/68), activation
  `app/arena-organic-activation.js` (52/52), processor CLI, hash-only
  ledger `organic_new=0`, hub section in `arena-live-lane.html`.

## Gaps this lane closes
1. Commitment ordering was a manually supplied timestamp. Add a hash-only
   commitment registry (`app/arena-organic-commitments.json`): record
   commitment (hash + created/received timestamps, no text) BEFORE reveal;
   processing a real submission requires a matching pending registry entry
   with identical received-at; entry flips to revealed_processed only on
   successful processing. Duplicate/unknown/mismatched commitments fail
   closed. Registry is hash-chained and verifiable.
2. Processor JSON reads were not PowerShell-encoding safe. Use
   `scripts/arena-json-file.mjs` (UTF-16LE/BE BOM, UTF-8 BOM, BOM-less
   UTF-16LE) for commitment/payload/ledger/registry reads.
3. Checker of record was cap41 only. Route claim/problem text through
   Promo Ultimate first (delegates down Promo6→…→cap lineage), falling
   back to cap41 only on ABSTAIN; record which checker decided. A REJECT
   from either is final (no checker shopping past a REJECT).
4. First-problem tool for Terry: regenerate standalone offline submit
   tool (single HTML, inlined intake+activation, CSP no-network) as
   `your_files/aethyro-arena-organic-first-problem-tool.html`, plus
   one-step-at-a-time instructions in the receipt: exact save name
   "arena organic first problem", send commitment JSON only, wait for
   recorded confirmation, then reveal payload. Tool must warn: real
   problem in own words, no PII/secrets/links, attestation required.
5. Hub shows commitment registry state (pending/recorded counts,
   organic_new) honestly from JSON; no invented activity.

## Bars
- New/extended tests pass; organic intake 68/68 and activation ≥52/52
  preserved (assertions not weakened); full node suite 221/221 target.
- Fixture/synthetic submissions never count, never write registry/ledger.
- Rejected/duplicate/mismatched reveals never increment organic_new and
  never flip a registry entry to revealed_processed.
- Problem text never enters registry, ledger, receipts, or hub.
- `organic_new` stays 0 until Terry's real hash-committed problem is
  revealed and processed. This lane does NOT fabricate a first problem.

## Ceiling
Diagnostic intake only: counts toward no evaluation n, establishes no
baseline, licenses no capability/promotion/general-intelligence claim.
Provenance is Terry attestation only. Submissions burned for promotion,
never trained on, never in evaluation sets. live_write=false,
public_claim=false, promotion none.
