# Organic intake complete receipt — 2026-12-31

Prereg frozen before code:
`docs/prereg-2026-12-31-organic-intake-complete.md`
sha256 cb11d1750072603aaf4a2400183a56d7eee8a1256a6ffe9d07a8adf47f4c0f59

## Built
- Hash-only commitment registry `app/arena-organic-commitments.json`
  (append-only recorded/revealed_processed events, hash-chained,
  verifiable; pending/recorded/revealed counts). Recording happens
  BEFORE reveal; real processing requires a matching pending entry with
  identical created/received timestamps; success flips via a
  revealed_processed event. Duplicate, unrecorded, mismatched, tampered,
  text-bearing, and replayed commitments fail closed with no count.
- Processor CLI: `--record-commitment` step, registry-required reveal,
  received-at derived from registry (explicit arg must match),
  PowerShell-encoding-safe JSON reads (UTF-16/BOM), checker routing
  Promo Ultimate first, cap41 only on ABSTAIN, REJECT final.
- First-problem tool: standalone offline HTML regenerated from current
  modules (CSP connect-src none, no external scripts, no storage),
  delivered as `your_files/aethyro-arena-organic-first-problem-tool.html`.
  Save name for Terry: **arena organic first problem**.
- Hub (`arena-live-lane.html`) shows registry pending/recorded/revealed
  and organic_new honestly from JSON.

## Terry first-problem steps (one at a time in chat)
1. Open the first-problem tool, enter a real problem in your own words
   (no names/emails/phones/addresses/keys/links), claimed answer,
   optional one-line checkable claim, attest + consent.
2. Generate commitment; send the commitment JSON only to Mira.
3. Mira records it in the registry and confirms recorded + timestamp.
4. Only then download/send the payload file for reveal processing.
5. Result is hash-only ledger + registry flip; ABSTAIN = deficit
   candidate for human review, never a capability claim.

## Verification
- organic-intake 68/68, organic-activation 64/64 (12 new registry/CLI
  assertions incl. UTF-16 payload, tamper, replay, fixture wall),
  live-lane 33/33, keyless 46/46, full node suite 221/221.
- Shipped state honest: `organic_new=0`, registry pending 0, entries 0.
  No first problem fabricated; Terry's real hash is the next step.

## Ceiling
Diagnostic intake only: counts toward no evaluation n, establishes no
baseline, licenses no capability/promotion/general-intelligence claim.
Provenance Terry attestation only. Submissions burned for promotion,
never trained on, never in evaluation sets. live_write=false,
public_claim=false, promotion none. No API keys used.
