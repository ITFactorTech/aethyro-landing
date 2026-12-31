# Promo6 scoring commitment receipt — 2026-12-31 (draft, local)

- Capability: `arena.promo6.nested_grouped_bundle`, session `scoring`
- Context: `arena.promo6.nested_grouped_bundle:scoring-v1`
- Commitment received 2026-12-31 18:33 EST: `2e3889f4b16c924d79308e10fdd581658ca8da8e0cb73c23cc39e71b4a77fc8d`
- Commitment format verified: 64-char lowercase hex. Seed never seen by Mira;
  fresh Terry-held seed saved as "arena promo6 scoring seed".
- Preregistration frozen before candidate code:
  `docs/prereg-2026-12-31-arena-promo6-nested-grouped-bundle.md`
  sha256 `8289a0f5656e0b2e3b6292a124be43261855f0e487b8930c234630213d0894e7`
  (re-verified this step). Commitment recorded against it before any
  scoring run; scoring not yet run, repeated_runs 0, promotion none,
  public none, `live_write=false`.
- Recorded in `app/arena-promo6-prereg-receipt.json` custody block; status
  `preregistration_frozen_commitment_recorded_scoring_not_run_promotion_none_public_none`.
  No ledger event appended for a commitment.
- Package ready: `aethyro-arena-promo6-package.zip`
  sha256 `c85fbd301180ce035b30f0382aec4529b98ba5e9a705c0f934aa5163acd360bb`,
  manifest verified 74/74 OK against zip contents. Package code was not
  executed in this recording step; prior burned-dummy rehearsal stands
  (baseline 0/400 abstained 400, candidate 400/400 wrong-PASS 0,
  transfer/retention-immediate 200/200 — rehearsal only, not a claim).
- Next: Terry downloads/unzips package, verifies manifest on his machine,
  then runs scoring locally one step at a time in chat — hidden seed prompt
  first, then `ARENA_PROMO6_SEED` with
  `node scripts/arena-promo6.mjs scoring 2e3889f4b16c924d79308e10fdd581658ca8da8e0cb73c23cc39e71b4a77fc8d`.
  Scorer verifies reveal against commitment before generating any tasks.
  Mira receives output JSON only, never seed. One-shot; do not re-run
  after a successful run.
- Ceiling: bounded deterministic family, promotion-tier custody if scored
  under Terry-held seed; commitment only, no scoring result yet, not
  general intelligence, no public claim. Retention 24h/7d/30d pending
  fresh Terry-held seeds each and never blocks other work.
  Draft/local only — nothing committed, pushed, merged, or deployed.
