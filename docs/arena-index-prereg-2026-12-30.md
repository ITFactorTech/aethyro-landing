# Prereg — Arena draft surfaces index (Phase 4 arm, local draft)

Frozen: 2026-12-30T11:13:13-05:00, before building. Branch: `draft/arena-v1`.
Scope: local draft only. No public claim, no merge, no deploy, no promotion,
no live write, no new scoring, no new capability claim. Integration only:
one index surface linking the existing Arena draft surfaces, with tier
labels that add no claim any linked record lacks.

## Problem observed before build

The draft surfaces exist but are islands: `app/arena.html` (checker),
`app/arena-proof-cards.html`, `app/arena-agent-village.html`,
`app/arena-seasons.html` carry no links to each other; the skill registry
(`app/arena-skill-registry.json`) has no HTML surface at all. Two sibling
surfaces are present in the working tree but uncommitted at freeze time
(`app/arena-challenge.html` Challenge Mode quarantine intake,
`app/arena-promo1-proof-card.html`); this arm links them, does not edit
them, and its link check fails closed if they disappear. Proof Cards lag
the registry (34 cards rendered vs 46 pilot registry entries) — the index
must say so, not imply completeness.

## Design fixed in advance

1. **Manifest model, not hand-written HTML.** `app/arena-index.js` (pure,
   UMD, no fs/network) holds the surface manifest + validator + renderer.
   `scripts/arena-index.mjs` reads the real source files (registry,
   proof-cards, village, seasons, promo1 card JSON), fills counts from
   them, validates, and emits `app/arena-index.json` + `app/arena-index.html`
   (noindex, nofollow). `--check` = byte-identical rebuild.
2. **Surfaces linked (exactly these, relative links only):** Proof Cards
   (pilot), Promo1 Proof Card (promotion-tier, listed separately, never
   blended with pilot), Challenge the Checker (`arena.html`), Challenge
   Mode quarantine intake (`arena-challenge.html`), Agent Village,
   Seasons, Skill Registry (JSON). No external URLs anywhere in the index.
3. **Honest tier label per surface, mandatory.** Each entry carries a
   `tier_label` and `ceiling` from a fixed allowlist keyed by surface id;
   the validator rejects a missing, altered, or cross-surface label
   (e.g. pilot surface wearing the promotion label = tier laundering,
   rejected). Counts in labels are filled from source data at build time
   and re-checked against it; a count that disagrees with its source
   fails the build.
4. **Authority flags false everywhere:** `public_claim: false`,
   `live_write: false`, `promotion: "none"` on the model and every entry.
   Validator rejects any other value, any extra key (allowlist), any
   duplicate/missing/unknown surface id, any non-relative href.
5. **Target checks at build time (fail closed):** every linked file
   exists; every linked HTML target carries `noindex`; seasons data is
   `synthetic: true`; village agents/activity are empty and queue
   `not_wired`; promo1 card tier is `promotion`; registry summary matches
   the counts the index prints; index is absent from `sitemap.xml` and no
   public page links to it (checked in tests against repo root HTML).
6. **Backlinks:** committed surfaces get one nav link back to the index —
   `arena.html` and `arena-seasons.html` by hand, village via its renderer
   + rebuild, proof-cards via its generator template and the identical
   edit in the generated page (generator NOT rerun: `arena-proof-card.js`
   has uncommitted sibling-arm changes this arm must not absorb).
   Challenge Mode / Promo1 card backlinks are their own arms' call —
   noted, not edited here.
7. **Index hash:** canonical-JSON sha256 over the manifest entries +
   source hashes, printed on the page; tampering with a label or count
   breaks validation (tests mutate and expect rejection).

## Pass bar

`scripts/arena-index-test.mjs` passes, including negative controls:
tier-label swap, count drift vs source, authority flag flip, external
href, missing/duplicate surface, extra key, noindex removal on a target
(simulated), public-page link to index (simulated), sitemap inclusion
(simulated). Builder `--check` clean; village `--check` still clean after
backlink; seasons/proof-card data untouched. Anything else = FAIL,
receipt kept either way.

## Ceiling

An index of drafts is not evidence. Linking pilot and promotion-tier
surfaces from one page does not merge their tiers, promote anything, or
make any surface public. Public launch/wording remains Terry's tap.
