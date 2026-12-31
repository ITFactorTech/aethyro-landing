# Promo5 scoring commitment receipt — 2026-12-31 (draft, local)

- Capability: `arena.promo5.disjunctive_routed_bundle`, session `scoring`
- Context: `arena.promo5.disjunctive_routed_bundle:scoring-v1`
- Commitment received 2026-12-31 17:26 EST: `06d9f5f727a10d0570198a3833e82ce6137b683de41af0ad072ca20ee535b8ad`
- Commitment format verified: 64-char lowercase hex. Seed never seen by Mira;
  fresh Terry-held seed saved as "arena promo5 scoring seed".
- Preregistration frozen before candidate code:
  `docs/prereg-2026-12-31-arena-promo5-disjunctive-routed-bundle.md`
  sha256 `00176f14ab831253824a379a8c91f91b1f293bb0dec7c8f8904d246ed6b49e18`.
  Commitment recorded against it before any scoring run; scoring not yet run,
  repeated_runs 0, promotion none, public none, `live_write=false`.
- Recorded in `app/arena-promo5-prereg-receipt.json` custody block; status
  `preregistration_frozen_commitment_recorded_scoring_not_run_promotion_none_public_none`.
  No ledger event appended for a commitment.
- Package ready: `aethyro-arena-promo5-package.zip`
  sha256 `2d965c5cc2f2259c68772edac883e398dbdedbe34a555ba8d26945d659ef8ce1`,
  manifest verified 71/71 OK against zip contents. Package code was not
  executed in this recording step; prior burned-dummy rehearsal stands
  (baseline 0/400 abstained 400, candidate 400/400 wrong-PASS 0,
  transfer/retention-immediate 200/200 — rehearsal only, not a claim).
- Next: Terry downloads/unzips package, verifies manifest on his machine,
  then runs scoring locally one step at a time in chat — hidden seed prompt
  first, then `ARENA_PROMO5_SEED` with
  `node scripts/arena-promo5.mjs scoring 06d9f5f727a10d0570198a3833e82ce6137b683de41af0ad072ca20ee535b8ad`.
  Scorer verifies reveal against commitment before generating any tasks.
  Mira receives output JSON only, never seed. One-shot; do not re-run
  after a successful run.
- Ceiling: bounded deterministic family, promotion-tier custody if scored
  under Terry-held seed; commitment only, no scoring result yet, not
  general intelligence, no public claim. Retention 24h/7d/30d pending
  fresh Terry-held seeds each and never blocks other work.
  Draft/local only — nothing committed, pushed, merged, or deployed.
