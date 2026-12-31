# Promo4 retention-24h commitment receipt — 2026-12-31 (draft, local)

- Capability: `arena.promo4.routed_composed_bundle`, checkpoint `retention-24h`
- Context: `arena.promo4.routed_composed_bundle:retention-24h-v1`
- Commitment received 2026-12-31 15:44 EST: `0ff31b8c88de44604a5407adc477d02d44ecc3875d0bb6161277130dbb075d2b`
- Commitment format verified: 64-char lowercase hex. Seed never seen by Mira;
  fresh Terry-held seed saved as "arena promo4 retention-24h seed", scoring seed not reused.
- Scoring was 2026-12-30 18:47:22 EST; checkpoint due 2026-12-31 18:47:22 EST.
  Commitment recorded before due time; scoring only at/after 18:47:22 EST today —
  harness refuses early runs without burning the checkpoint. Checkpoint not yet run.
- Recorded as `retention_commitments` sidecar in `app/arena-promo4-record.json`;
  ledger events unchanged (4 events, head `d37f9ebf…83e`), retention_status pending,
  promotion none. No ledger event appended for a commitment.
- Package ready: `aethyro-arena-promo4-retention-package.zip`
  sha256 `ff0000d99931f5d6ce72609776092e1823936764b1bd3cd9cbc94e2c86233acd`,
  manifest verified 67/67 OK against zip contents. Seed tool present alongside package.
- Next: Terry downloads/unzips package, verifies manifest on his machine, then at/after
  18:47:22 EST runs checkpoint locally one step at a time in chat:
  `node scripts/arena-retention.mjs promo4 retention-24h 0ff31b8c88de44604a5407adc477d02d44ecc3875d0bb6161277130dbb075d2b --scoring-at 2026-12-30T18:47:22-05:00`
  Mira receives output JSON only, never seed. One-shot; do not re-run after a successful run.
- Ceiling: bounded deterministic family, promotion-tier custody; commitment only,
  no retention result yet, no public claim, 7d/30d pending fresh Terry-held seeds each.
  Draft/local only — nothing committed, pushed, merged, or deployed.
