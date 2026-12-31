# Receipt — Arena Seasons + Leaderboard (Phase 3 arm, local draft)

Prereg: `docs/arena-seasons-prereg-2026-12-30.md` (frozen before build).
Branch: `draft/arena-v1`, local only. No public claim, no merge, no deploy,
no promotion, no live write, no real participants. All data synthetic.

## Built

- `app/arena-seasons.js` — pure scoring/validator (UMD, no fs, no network).
  Season lifecycle `draft → open → closed → frozen`, rules hashed at
  creation and re-verified at intake/scoring/transition; scoring allowlist
  (`verified_pass`/`verified_fail`/`abstain` with receipt+instance hashes,
  verdict match, pseudonymous `id_<hex>` identities); separate engagement
  ledger; hash-chained event log; deterministic ranking.
- `scripts/arena-seasons.mjs` — deterministic synthetic demo builder,
  `--check` byte-identity mode.
- `app/arena-seasons.json` — synthetic demo: season-synthetic-001 frozen,
  pilot board 3 entries (scores 7 / 5.1213 / 1), promotion board 1 entry
  (9), 4 rejected gaming receipts kept visible (engagement injection,
  instance farming, backdating, cross-tier), engagement summary stamped
  `capability_evidence: false`. Rules hash
  `575a3f1994276e1f65a185abdcf356c639ded84f49ed0c44bfcec6b518b538b4`.
- `app/arena-seasons.html` — noindex draft page, synthetic banner, ceiling
  rendered from the data file.
- `scripts/arena-seasons-test.mjs` — **44 pass, 0 fail**.

## The wall, as tested

- Engagement flood (all 8 types) into scoring input → identical board hash;
  each rejected `engagement_never_scores`. Smuggled `likes` field on a
  verified event → whole event rejected (field allowlist). Wall both ways:
  scoring types rejected from the engagement ledger.
- Mandatory ceiling on every board; validator rejects altered ceiling,
  engagement fields anywhere on a board, merged/unknown tier, any authority
  flag not false, rank disorder, board-hash mismatch.
- Rank ≠ capability evidence, stated in code, data, page, and this receipt.
  Nothing feeds training/routing/registry/promotion
  (`live_write/promotion_eligible/training_eligible/capability_evidence`
  all false on season, boards, entries, engagement summary).

## Anti-gaming, as tested

Replay, instance farming, no-receipt, verdict mismatch, PII identity,
outside-window, backdating skew, unknown type — all rejected with named
reasons. Volume farming capped (50 hard passes → ≤ daily cap 20);
sqrt diminishing on repeat same-capability/day; sybil instance decay
(9 → 9·0.5⁴ for 5th identity on one instance); fail penalty floors score
at 0 with fails visible for tie-breaks; 20 abstains earn 0. Pilot/promotion
boards never merge. Shuffled input → identical board hash. Chain tamper
detected. Illegal lifecycle transitions and rules tamper fail closed.

## Honest limits

- Receipt hashes are checked for shape, not against a live checker/ledger —
  wiring to real proof receipts is a future arm, gated.
- Sybil decay trades off against legitimate late solvers of a popular
  instance; parameters are frozen-per-season, tunable only by new season.
- Identity issuance, auth, persistence, and any real season are out of
  scope; opening a real/public season is Terry's tap.
- PASS here is mechanism correctness on synthetic fixtures only — not
  capability evidence, not engagement evidence, not a public claim.
