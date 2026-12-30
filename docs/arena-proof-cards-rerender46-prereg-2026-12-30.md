# Prereg — Arena Proof Cards rerender to 46 pilot (Phase 5 arm, local draft)

Frozen: 2026-12-30T11:14:37-05:00, before building. Branch: `draft/arena-v1`.
Scope: local draft only. No public claim, no merge, no deploy, no promotion,
no live write, no new scoring, no new capability claim. Rendering only:
close the disclosed lag between Proof Cards and the skill registry.

## Problem observed before build

`app/arena-proof-cards.json` / `.html` render 34 pilot cards
(cap1–cap29 + compose1–compose5, generated 2026-12-29). The verified skill
registry holds 46 pilot entries (cap1–cap41 + compose1–compose5) plus
promo1 promotion-tier, listed separately. The Phase 4 surfaces index
discloses the lag ("34 cards rendered; the registry holds 46 pilot
entries, so this page lags the registry"). Missing are cap30–cap41
(12 records, all already in the registry with recomputed hashes/chains).
A missing card is not a result; equally, rendering one adds no evidence.

## Design fixed in advance

1. **Generator widened, fail-closed.** `scripts/arena-proof-cards.mjs`
   renders cap1–cap41 + compose1–compose5 = 46 cards, in that order
   (existing 34 keep their relative order; cap30–cap41 insert before the
   compose cards). Before writing anything it asserts: exactly 46 cards,
   every model `tier: "pilot"`, `valid: true`, `claim_allowed: true`,
   capability ids unique, and the id set exactly equals the registry's
   pilot entry ids (read from `app/arena-skill-registry.json`). Any
   mismatch throws and writes nothing.
2. **Exclusions listed, not silently dropped.** Non-capability records
   (capture-audit, custody-rehearsal, multidecider, specificity,
   ledger-audit, ledger-checkpoint) stay unrendered and named in the
   output note. Promo1 stays out of this page entirely — it is
   promotion-tier with its own card; tiers never blend on one page.
3. **No claim change.** Cards are deterministic renderings of existing
   ledger records via `app/arena-proof-card.js`. The 34 previously
   rendered models must come out byte-identical (same `card_hash`es);
   if the working-tree renderer (which carries uncommitted sibling-arm
   promo1 changes) alters any pilot model vs the committed renderer,
   that is a FAIL to disclose, not absorb silently. This arm does not
   edit or commit the sibling renderer changes.
4. **`--check` mode.** `node scripts/arena-proof-cards.mjs --check`
   rebuilds in memory and exits nonzero unless emitted JSON+HTML are
   byte-identical. Generated timestamp is a fixed string, so rerenders
   are deterministic.
5. **Index label follows the facts.** `app/arena-index.js` proof-cards
   label is recomputed from counts: lag wording only while
   rendered < registry pilot; at equality it must say all 46 pilot
   cards rendered and must not claim lag. A stale lag label, an
   over-count ("all 47"), or a promotion label on the pilot entry is
   rejected by the validator (negative controls in tests). Index
   JSON/HTML rebuilt; `index_hash` changes accordingly.
6. **Tests.** New `scripts/arena-proof-cards-test.mjs`: 46 count, id set
   = registry pilot set, all pilot/valid/claim-allowed, promo1 absent,
   HTML has 46 card articles + noindex + pilot banner + index backlink,
   stored models re-derive exactly from source records, `--check`
   clean, disclosures rendered where records carry them (e.g. cap38
   iteration1), absent from sitemap, no root public page links to it.
   Existing `scripts/arena-index-test.mjs` updated for the honest
   complete label and re-run green.

## Pass bar

Proof-cards test passes, index test passes, both `--check` modes clean,
34 prior card hashes unchanged, 12 new cards all pilot/valid. Anything
else = FAIL, receipt kept either way, lag disclosure stays if not closed.

## Ceiling

Rendering 46 pilot cards instead of 34 is completeness of presentation,
not new evidence: author-generated templates, bounded families, solo
developer/set-generator overlap, retention pending, promotion none.
Not promotion-tier, not public, not general intelligence. Public Proof
Card wording/launch, merge, and deploy remain Terry's taps.
