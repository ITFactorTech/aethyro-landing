# Promo2 retention-24h commitment receipt — 2026-12-31 (draft, local)

- Capability: `arena.promo2.heterogeneous_bundle3`, checkpoint `retention-24h`
- Context: `arena.promo2.heterogeneous_bundle3:retention-24h-v1`
- Commitment received 2026-12-31 12:55 EST: `ffda2b07f5f6edc9cc55de279125d94247b3f6929cef053294b17080daf1fdec`
- Commitment format verified: 64-char lowercase hex. Seed never seen by Mira;
  fresh Terry-held seed saved as "arena promo2 retention-24h seed", scoring seed not reused.
- Scoring was 2026-12-30 11:36 EST; checkpoint due 2026-12-31 11:36 EST (due time passed,
  checkpoint not yet run at time of this receipt).
- Recorded as `retention_commitments` sidecar in `app/arena-promo2-record.json`;
  ledger events unchanged (4 events, head `7785a240…cdd`), retention_status pending,
  promotion none. No ledger event appended for a commitment.
- Package ready: `aethyro-arena-promo2-retention-package.zip`
  sha256 `d2c19f0d43991c4084e9addfeab2c776b4f566848842e9cba289a04b1cf2a55c`,
  manifest verified 63/63 OK against zip contents. Seed tool present alongside package.
- Next: Terry downloads/unzips package, verifies manifest on his machine, then runs
  checkpoint locally one step at a time in chat; Mira receives output JSON only, never seed.
  One-shot; do not re-run after a successful run.
- Ceiling: bounded deterministic family, promotion-tier custody; commitment only,
  no retention result yet, no public claim, 7d/30d pending fresh Terry-held seeds each.
  Draft/local only — nothing committed, pushed, merged, or deployed.
