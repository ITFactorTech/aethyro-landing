# Keyless plan receipt 2026-12-31
Prereg docs/prereg-2026-12-31-keyless-plan.md sha256 60729d061da699ecdced74230c913ae90450d060c368a4b34df4d29a7e49f64d (frozen before code).
Built, no API keys: pinned real SEC/arXiv/OpenAlex fixtures (trimmed, full-payload sha cited)
+ 17 schema-drift variants 0 fake PASS; cross-check arXiv id in OpenAlex DOI PASS;
ETag/If-Modified-Since cache, per-host token bucket, exp backoff/Retry-After, circuit
breaker (3 fails open, cached fallback) wired into arena-live-fetch; noisy/adversarial
transfer 12 prompts all ABSTAIN 0 wrong; 3-domain composition exact [180,300,2026-01-25];
UTF-8-no-BOM guard script; custody/ledger audit 67 records clean (secret scan,
live_write/public_claim, reveal); shadow journal zero side effects; deterministic replay.
Live smoke: 9 PASS SEC/arXiv/OpenAlex, SAM ABSTAIN not_configured_api_key_required.
Tests: keyless 38/38, live-lane 33/33, solver 25/25, node suite 221/221, arena scripts pass.
Excluded key-gated: SAM key, GitHub OAuth/write, paid LLM/search. Ceiling: bounded
checker robustness, not general intelligence/live truth. live_write=false.
