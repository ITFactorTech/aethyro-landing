# Promo3 retention-24h receipt — 2026-12-31 (draft, local)

- Capability: `arena.promo3.learned_dependent_induction`, checkpoint `retention-24h`
- Context: `arena.promo3.learned_dependent_induction:retention-24h-v1`
- Commitment (recorded 2026-12-31 15:38 EST): `6cdbd2e710832a090e3c37c6fe68709aa42bcdcd5251ae82d25dc85121785935`
- Run locally by Terry 2026-12-31T20:41:09.120Z (15:41 EST), elapsed 27.6h from scoring 2026-12-30 12:05:46 EST; due 2026-12-31 12:05:46 EST. Error file empty. Seed never seen by Mira; output JSON only.
- Reveal verified: true. Manifest 65/65 OK on Terry's machine before run. Harness v2.
- Result: n=200, fully_completed 200, correct_pass 200, completed 200, wrong_pass 0, abstained 0.
  Set hash `04f4fd03662c16cc0b49531ed6f381e0423975826965d4201c2478e09edbc209`.
- Determination: floors possessed (fully_completed/correct_pass/completion/abstention/coverage);
  wrong_pass inconclusive at n=200 — preregistered descriptive, Wilson CI cannot clear the 0.01
  ceiling at this n. allPass=false for that reason only; anyFail=false. Not a failure, not allPass.
- Frozen hashes in output re-verified locally 6/6 (promo3 scorer, cap17, promo3, promo2, custody, ledger).
- Ledger: existing 4 events replayed (entry hashes reproduced), chain ok, head unchanged
  `ccb72ffc…280`. Appending RETENTION_CHECKPOINT_PASSED was attempted through the frozen
  validator and REJECTED (`retention_without_live_promotion`) — promotion_state is none, so the
  event is audit-streamed in `app/arena-promo3-record.json`, projection unchanged,
  retention_status stays pending (7d/30d outstanding). Result recorded in
  `retention_results` sidecar, commitment marked run.
- Ceiling: bounded deterministic family, promotion-tier custody; retention-24h evidence only.
  Promotion none, no public claim, 7d/30d pending fresh Terry-held seeds each.
  Draft/local only — nothing committed, pushed, merged, or deployed.
