# Promo2 retention-24h receipt — 2026-12-31 (draft, local)

- Capability: `arena.promo2.heterogeneous_bundle3`, checkpoint `retention-24h`
- Context: `arena.promo2.heterogeneous_bundle3:retention-24h-v1`
- Commitment (recorded 2026-12-31 12:55 EST): `ffda2b07f5f6edc9cc55de279125d94247b3f6929cef053294b17080daf1fdec`
- Run locally by Terry 2026-12-31T17:57:39.376Z (12:57 EST), elapsed 25.4h from scoring 2026-12-30 11:36 EST; due 2026-12-31 11:36 EST. Error file empty. Seed never seen by Mira; output JSON only.
- Reveal verified: true. Manifest 63/63 OK on Terry's machine before run.
- Result: n=200, fully_completed 200, correct_pass 200, completed 200, wrong_pass 0, abstained 0.
  Set hash `683e5bd6e7aa462f2dd21f926e35247ac73df4b3859fa199f030b1a7eeff3d46`.
- Determination: floors possessed (fully_completed/correct_pass/completion/abstention/coverage);
  wrong_pass inconclusive at n=200 — preregistered descriptive, Wilson CI cannot clear the 0.01
  ceiling at this n. allPass=false for that reason only; anyFail=false. Not a failure, not allPass.
- Frozen hashes in output re-verified locally 5/5 (scorer, promo2, cap41, custody, ledger).
- Ledger: existing 4 events replayed (entry hashes reproduced), chain ok, head unchanged
  `7785a240…cdd`. Appending RETENTION_CHECKPOINT_PASSED was attempted through the frozen
  validator and REJECTED (`retention_without_live_promotion`) — promotion_state is none, so the
  event is audit-streamed in `app/arena-promo2-record.json`, projection unchanged,
  retention_status stays pending (7d/30d outstanding). Result recorded in
  `retention_results` sidecar, commitment marked run.
- Ceiling: bounded deterministic family, promotion-tier custody; retention-24h evidence only.
  Promotion none, no public claim, 7d/30d pending fresh Terry-held seeds each.
  Draft/local only — nothing committed, pushed, merged, or deployed.
