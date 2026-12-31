# Receipt — Arena draft surfaces index (Phase 4 arm, local draft)

Prereg: `docs/arena-index-prereg-2026-12-30.md` (frozen before build).
Branch: `draft/arena-v1`, local only. No public claim, no merge, no deploy,
no promotion, no live write, no new scoring. Integration only.

## Built

- `app/arena-index.js` — pure manifest/validator/renderer (UMD, no
  fs/network). Fixed 7-surface set; tier label + ceiling per surface are
  recomputed from source facts by the validator, so a swapped, softened,
  or count-drifted label fails closed. Key allowlists, authority flags
  (`public_claim/live_write` false, `promotion: "none"`) on model and
  every entry, canonical-JSON sha256 `index_hash`.
- `scripts/arena-index.mjs` — builder: reads registry / proof-cards /
  village / seasons / promo1-card JSON, fills counts from them, validates,
  checks every link target exists and every HTML target is `noindex`,
  emits `app/arena-index.json` + `app/arena-index.html` (noindex, nofollow,
  no scripts, no external refs). `--check` byte-identity clean.
- `app/arena-index.html` — links, each with its honest label:
  Proof Cards (**PILOT TIER ONLY — 34 cards rendered; registry holds 46
  pilot entries, page lags, missing card is not a result**), Promo1 Proof
  Card (**PROMOTION TIER**, one bounded family, listed separately, tiers
  never blended), Challenge the Checker (NO TIER demo), Challenge Mode
  quarantine intake (NO TIER, no verdict), Agent Village (46 pilot + 1
  promotion plots, agents none, queue not_wired), Seasons (SYNTHETIC
  FIXTURE), Skill Registry JSON (47 = 46 + 1, integrity hashes only).
  `index_hash 4000b56113d1d64c223a0c3db46829bf6d835123ba876b6b9fa6072215ce0d88`,
  registry_hash `6c31cd64…ae6f8` as read at build.
- Backlinks to the index added to committed surfaces: `app/arena.html`
  (also gained a local-draft/no-claim banner it lacked),
  `app/arena-seasons.html`, village via `renderVillageHtml` + rebuild
  (village `--check` clean, json/hash unchanged), proof-cards via
  generator template + identical edit in the generated page. The
  proof-cards generator was deliberately NOT rerun — `app/arena-proof-card.js`
  carries uncommitted sibling-arm changes this arm must not absorb;
  template and page agree on the banner, card content untouched.
- `scripts/arena-index-test.mjs` — **56 pass, 0 fail**. Village (48) and
  seasons (44) suites re-run green after backlinks.

## Negative controls, as tested

Pilot entry wearing the promotion label, "all 46 cards" completeness lie,
synthetic-label softening, ceiling tamper (model + entry), authority-flag
flips, extra keys, missing/duplicate/unknown surface, external href, href
retarget, hash tamper, count drift vs source, impossible card count,
invented village agents, non-synthetic seasons, promo1 tier demotion,
inconsistent registry counts, missing link target, `noindex` removal on a
target — all rejected. Index absent from `sitemap.xml`; no root public
page links to it (asserted against every root `*.html`).

## Honest limits

- `app/arena-challenge.html` and `app/arena-promo1-proof-card.html` were
  present but **uncommitted sibling-arm files** at build time. This arm
  links them and verifies them in the working tree; it did not edit them
  (no backlink there yet — their arms' call) and does not commit them.
  If they are withdrawn, the builder/test fail closed on missing targets
  rather than shipping a dangling or mislabelled index.
- Proof Cards still lag the registry (34 vs 46 pilot); rerendering them
  is a separate arm once the proof-card renderer settles. The index
  discloses the lag instead of hiding it.
- An index of drafts is not evidence; linking tiers merges/promotes
  nothing. Public launch, wording, merge, deploy remain Terry's taps.
