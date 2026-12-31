# Promo3 retention-24h commitment receipt — 2026-12-31 (draft, local)

- Capability: `arena.promo3.learned_dependent_induction`, checkpoint `retention-24h`
- Context: `arena.promo3.learned_dependent_induction:retention-24h-v1`
- Commitment received 2026-12-31 15:38 EST: `6cdbd2e710832a090e3c37c6fe68709aa42bcdcd5251ae82d25dc85121785935`
- Commitment format verified: 64-char lowercase hex. Seed never seen by Mira;
  fresh Terry-held seed saved as "arena promo3 retention-24h seed", scoring seed not reused.
- Scoring was 2026-12-30 12:05:46 EST; checkpoint due 2026-12-31 12:05:46 EST (due time passed,
  checkpoint not yet run at time of this receipt).
- Recorded as `retention_commitments` sidecar in `app/arena-promo3-record.json`;
  ledger events unchanged (4 events, head `ccb72ffc…280`), retention_status pending,
  promotion none. No ledger event appended for a commitment.
- Package ready: `aethyro-arena-promo3-retention-package.zip`
  sha256 `e9ac0bedfd406705ff26665f4477624ba93a2e46e8c4b7e72aec4b02cf3230a8`,
  manifest verified 65/65 OK against zip contents. Seed tool present alongside package.
- Next: Terry downloads/unzips package, verifies manifest on his machine, then runs
  checkpoint locally one step at a time in chat:
  `node scripts/arena-retention.mjs promo3 retention-24h 6cdbd2e710832a090e3c37c6fe68709aa42bcdcd5251ae82d25dc85121785935 --scoring-at 2026-12-30T12:05:46-05:00`
  Mira receives output JSON only, never seed. One-shot; do not re-run after a successful run.
- Ceiling: bounded deterministic family, promotion-tier custody; commitment only,
  no retention result yet, no public claim, 7d/30d pending fresh Terry-held seeds each.
  Draft/local only — nothing committed, pushed, merged, or deployed.
