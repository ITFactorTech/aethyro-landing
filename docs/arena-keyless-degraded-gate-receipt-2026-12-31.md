# Keyless degraded-gate receipt 2026-12-31
Prereg addendum frozen before code sha256 79f544fecb0c23a960b097e851a36db26cbbac2859f57b73525178bc15d22216.
Verified: (1) fixtures committed app/arena-keyless-fixtures.json sha256
70a707d5fa30eae23bc6516373b152eea158a650493668e9110642090239923d, now pinned
in keyless receipt; 17 drift rows + 12 adversarial prompts derive from
committed fixtures/code. Audit hash for live receipt was stale (audit ran
before live smoke rewrite) and audit hashed its own receipt (self-hash
impossible) — both fixed: audit excludes itself, runs after live fetch;
67/67 audit hashes match tree, 0 mismatches.
(2) Receipt redaction now enforced: redactReceipt deep-strips
authorization/cookie/token/api-key/secret/password/headers keys and scrubs
api_key=/token= query values before live + keyless receipts are written;
spot-check: no sensitive keys in either receipt, payload sha256 kept.
(3) Degraded pauses promotion: circuit-open/http/fetch/schema failure =>
degraded=true, promotion_paused=true, promotion_eligible_pass=0, breaker
fallback none_promotion_paused (was cached_or_local); 304 cache PASS
promotion_eligible=false; SAM not_configured excluded, does not degrade.
Live rerun: 9 PASS SEC/arXiv/OpenAlex, SAM ABSTAIN, health degraded=false
promotion_paused=false promotion_eligible_pass=9 stale_cache_pass=0.
Tests: keyless 46/46, live-lane 33/33, node suite 221/221.
Ceiling: bounded checker robustness, not general intelligence/live truth.
live_write=false, public_claim=false, promotion none.
