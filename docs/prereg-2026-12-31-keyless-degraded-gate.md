# Prereg addendum — keyless degraded gate (2026-12-31, before 22:00 runs)
Frozen before code. Verifies three checks on PR #304:
(1) Fixture pinning: 17 drift rows + 12 adversarial prompts derive from
committed fixtures/code; keyless receipt pins fixtures file SHA-256 and
audit file hashes must match the tree at receipt generation (regenerate
audit AFTER any live-receipt rewrite, never before).
(2) Receipt redaction: enforced, not implicit — deep-strip sensitive keys
(authorization/cookie/token/api-key/secret/password/headers) and scrub
api_key=/token= query values in strings before any receipt is written.
(3) Degraded pauses promotion: circuit-open / http / fetch / schema
failure => connector state degraded, promotion_paused=true, NO stale
fallback counted; 304 cache PASS is promotion_eligible=false; SAM
not_configured (key-gated, excluded) does not degrade the keyless lane.
Bars: new tests pass, existing suite passes, live smoke rerun receipt
shows degraded=false/promotion_paused=false on 9 PASS + SAM ABSTAIN.
Ceiling unchanged: bounded checker robustness, not general intelligence.
live_write=false, public_claim=false, promotion none.
