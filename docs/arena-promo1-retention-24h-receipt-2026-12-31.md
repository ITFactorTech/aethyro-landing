# Promo1 retention-24h receipt — 2026-12-31 (draft, local)

- Capability: `arena.promo1.two_step_percent`, checkpoint `retention-24h`
- Context: `arena.promo1.two_step_percent:retention-24h-v1`
- Commitment (recorded 2026-12-30 13:17 EST): `a15303e2f7b213692c3d97628c59295f2b01a61ebdb822ab40dc873de03b7388`
- Run locally by Terry 2026-12-31T17:50:44.500Z (12:50 EST), elapsed 25.9h from scoring 2026-12-30 10:57 EST; due 2026-12-31 10:57 EST. Error file empty. Seed never seen by Mira; output JSON only.
- Reveal verified: true. Manifest 63/63 OK on Terry's machine before run.
- Result: n=200, fully_completed 200, correct_pass 200, completed 200, wrong_pass 0, abstained 0.
  Set hash `7e2f058f681f2186e580c84903f25bd1786bd81cf8e53214216270ec20832813`.
- Determination: floors possessed (fully_completed/correct_pass/completion/abstention/coverage);
  wrong_pass inconclusive at n=200 — preregistered descriptive, Wilson CI cannot clear the 0.01
  ceiling at this n. allPass=false for that reason only; anyFail=false. Not a failure, not allPass.
- Frozen hashes in output re-verified locally 5/5 (scorer, generator, cap1, custody, ledger).
- Ledger: existing 4 events replayed, head unchanged `7652732e…e1f`. Appending
  RETENTION_CHECKPOINT_PASSED was attempted through the frozen validator and REJECTED
  (`retention_without_live_promotion`) — promotion_state is none, so the event is audit-streamed
  in `app/arena-promo1-record.json`, projection unchanged, retention_status stays pending
  (7d/30d outstanding). Result recorded in `retention_results` sidecar, like commitments.
- Ceiling: bounded deterministic family, promotion-tier custody; retention-24h evidence only.
  Promotion none, no public claim, 7d/30d pending fresh Terry-held seeds each.
