# Promo4 retention-24h receipt — 2026-12-31

- Capability: `arena.promo4.routed_composed_bundle`, checkpoint `retention-24h`
- Context: `arena.promo4.routed_composed_bundle:retention-24h-v1`
- Commitment (recorded 2026-12-31 15:44 EST, before due): `0ff31b8c88de44604a5407adc477d02d44ecc3875d0bb6161277130dbb075d2b`
- Run locally by Terry 2026-12-31T23:47:25.589Z (18:47:25 EST), elapsed 24h from
  scoring 2026-12-30 18:47:22 EST; due 2026-12-31 18:47:22 EST — run 3.589s after
  due, not early. Error file empty. Seed never seen by Mira; output JSON only.
- Reveal verified: true. Manifest 67/67 OK on Terry's machine before run. Harness v3.
- Result: n=200, fully_completed 200, correct_pass 200, completed 200,
  wrong_pass 0, abstained 0.
  Set hash `12c0d8d18ececbbc452ccb114bc162c5f2a7ff414d7c2ee6587966dbf233c2be`.
- Determination: floors possessed (fully_completed/correct_pass/completion/
  abstention/coverage); wrong_pass inconclusive at n=200 — preregistered
  descriptive, Wilson CI cannot clear the 0.01 ceiling at this n.
  allPass=false for that reason only; anyFail=false. Not a failure, not allPass.
- Frozen hashes in output re-verified locally 7/7 (promo4/promo3 scorers, cap17,
  promo4, promo3, custody, ledger).
- Ledger: existing 4 events replayed (entry hashes reproduced), chain ok, head
  unchanged `d37f9ebf…83e`. Appending RETENTION_CHECKPOINT_PASSED was attempted
  through the frozen validator and REJECTED (`retention_without_live_promotion`)
  — promotion_state is none, so the event is audit-streamed in
  `app/arena-promo4-record.json`, projection unchanged, retention_status stays
  pending (7d/30d outstanding). Result recorded in `retention_results` sidecar,
  commitment marked run.
- Checkpoint rebuilt after record edit: 53 records / 212 events, VERIFIED
  (dummy_test_key_burned signer, as before), digest `81011204…95d`.
- Ceiling: bounded deterministic family, promotion-tier custody; retention-24h
  evidence only. Promotion none, no public claim, 7d/30d pending fresh
  Terry-held seeds each. Retention never blocks building.
