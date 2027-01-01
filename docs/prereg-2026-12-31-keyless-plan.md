# Prereg — Keyless plan (Terry pasted plan, 2026-12-31)
Frozen before code. No API keys: SAM/GitHub-OAuth/paid APIs excluded, fail-closed ABSTAIN.
Scope: (1) SEC/arXiv/OpenAlex fixtures + schema-drift (drop/mutate/zero/malformed/pagination/cross-check),
ETag/If-Modified-Since cache, per-host token bucket, exp backoff; (2) noisy/adversarial transfer
(typos, mixed units, missing/ambiguous/conflicting/unsolvable => ABSTAIN, never guess),
2-3 domain composition with exact intermediate receipts; (3) UTF-8-no-BOM guard;
(4) custody/ledger audit (manifest-style sha, reveal flags, secret-pattern scan, frozen drift);
(5) shadow journal (proposed actions, no side effects), deterministic replay of pinned
fixtures, circuit breaker (5xx/429/schema/latency => pause + cached fallback).
Bars: all new tests pass; adversarial wrong-answer rate 0 (ABSTAIN allowed);
composition exact; drift never PASS on malformed/zero; breaker opens at 3 consecutive
failures; full existing suite still passes. Ceiling: robustness of bounded checkers,
not general intelligence, not live truth. live_write=false, public_claim=false.
