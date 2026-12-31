# Receipt — Arena Proof Cards rerender to 46 pilot (Phase 5 arm, local draft)

Prereg: `docs/arena-proof-cards-rerender46-prereg-2026-12-30.md`
(frozen 2026-12-30T11:14:37-05:00, before build).
Branch: `draft/arena-v1`, local only. No public claim, no merge, no deploy,
no promotion, no live write, no new scoring. Rendering only.

## Result: PASS — lag closed

Proof Cards now render **46 pilot cards** (cap1–cap41 + compose1–compose5),
exactly the registry's 46 pilot entries. The Phase 4 index lag disclosure
(34 rendered vs 46 registry) is closed; the index label now reads
"PILOT TIER ONLY — all 46 pilot cards rendered; the registry holds 46
pilot entries" and is recomputed from counts, so lag wording returns
automatically if the count ever drops below the registry again.

## Built / changed

- `scripts/arena-proof-cards.mjs` — cap range widened 29 → 41; fail-closed
  guard before any write (exactly 46 cards, id set = registry pilot ids,
  every card pilot/valid/claim-allowed, ids unique; mismatch throws and
  writes nothing); `--check` byte-identity mode; fixed generated
  timestamp `2026-12-30T11:14:54-05:00`; exclusions in the output note
  now also name ledger-checkpoint and promo1 (promotion-tier, own card,
  never blended onto the pilot page).
- `app/arena-proof-cards.json` + `.html` (noindex) — rerendered. New
  cards: cap30 data_structures, cap31 boolean_circuits, cap32
  binary_arithmetic, cap33 finite_fields, cap34 cryptography_arithmetic,
  cap35 coding_theory, cap36 information_theory, cap37
  probability_distributions, cap38 bayesian_inference (iteration1_fail
  disclosure rendered), cap39 markov_chains, cap40 game_theory, cap41
  optimization — all pilot, valid, acquisition, retention pending,
  promotion none.
- `app/arena-index.js` — proof-cards label conditional on counts
  (complete vs lag); validator still rejects count > registry pilot,
  stale lag label, over-count, and tier-label swaps.
- `app/arena-index.json` + `.html` — rebuilt, `--check` clean.
  `index_hash 4a301b1b90973a3f33d09e26cbbee3a7b241013d247d5dafbec8f8724cdc812f`
  (was `4000b561…0d88`), registry_hash unchanged `6c31cd64…ae6f8`,
  facts `proof_cards.count = 46`.
- `scripts/arena-proof-cards-test.mjs` — new, **118 pass, 0 fail**
  (46 count, id set = registry pilot set, cap30–41 present, order,
  promo1 absent, all pilot/valid/retention-pending, stored models
  re-derive exactly from all 46 source records, HTML 46 articles +
  noindex + banner + backlink + no scripts/external refs, disclosures
  rendered, generator `--check` clean, sitemap/public-page absence).
- `scripts/arena-index-test.mjs` — updated for the honest complete
  label, **58 pass, 0 fail** (was 56; added lag-wording-returns and
  stale-lag-label-rejected controls; completeness-lie control is now
  the "all 47" over-count).
- Neighbor suites re-run green: agent-village 48, seasons 44,
  promo1-proof-card 63/63.

## No-claim-change verification

- The 34 previously rendered models are **byte-identical** after rerender
  (model-by-model diff against pre-rerender snapshot: 0 diffs, same
  `card_hash`es). Only presentation completeness changed.
- Renderer equivalence checked at freeze: committed renderer
  (`f6e9dd3`) vs working-tree renderer (then-uncommitted sibling promo1
  extension) produced identical model+HTML+text for all 46 pilot
  records (0 diffs). During this arm the sibling work landed as local
  commit `de6ffa3`; this arm did not edit the renderer.

## Honest limits

- 46 rendered pilot cards is completeness of presentation, not new
  evidence: author-generated templates, bounded families, solo
  developer/set-generator overlap, retention checkpoints pending,
  promotion none. Not promotion-tier, not public, not general
  intelligence.
- Promo1 remains the only promotion-tier card, on its own page.
  Public Proof Card wording/launch, merge, and deploy remain Terry's taps.
