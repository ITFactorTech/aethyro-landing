# Prereg — Arena Living World live-state layer + city zoom-ins + connector docks (local draft)

Frozen: 2026-12-30T22:39:00-05:00, before building. Branch: `draft/arena-v1`.
Scope: local draft only. No public claim, no merge, no deploy, no promotion,
no live write, no keys/OAuth, no network, no new capability scoring, no
simulated activity.

## Question

Can a "living world" city surface be a pure, deterministic projection of
recorded ledger events (skill registry entries + their record files) plus
the connector catalog manifests — holographic theme, city zoom-ins
(overview → district → building → ledger timeline; dock ring → category →
dock) — such that every visual state is derived from an event or manifest
field, nothing is invented (no agents, no activity feed, no connected
accounts), and any fake-life / tier-laundering / fidelity mutation fails
closed?

## Population (fixed before build)

- Buildings: exactly the registry's 47 entries (46 pilot + 1 promotion-tier
  promo1; kinds cap 41 / compose 5 / promo 1), one building per entry.
  Districts are the three kinds: cap, compose, promo. Registry-excluded
  records are listed as excluded, never rendered as buildings.
- Ledger events: exactly the events in those 47 entries' record files
  (4 each = 188 at freeze; count recomputed, never asserted). Each record's
  chain is re-verified (prev_hash linkage + entry_hash recomputation) and
  each event sequence re-validated/folded through `app/arena-ledger.js`
  (`validate` on every prefix, `project` for final state). A record that
  fails chain or transition validation → builder refuses to emit.
- Connector docks: exactly the 39 catalog manifests in
  `app/arena-connectors-catalog.js` (7 categories), re-validated by the
  catalog's own `validateCatalog`. Every dock is `not_connected`,
  `live: false`, per-user manifest only; no OAuth links, no keys.
- No other population: no agent identities exist in the sources, so none
  are invented. There is no activity feed and no queue is wired.

## Rules fixed in advance

1. Source gates: builder runs the registry validator and the catalog
   validator first; either invalid → refuse to emit (fail closed). Model
   carries `source.registry_hash` and catalog count; mismatch with the
   sources it claims to project → invalid.
2. Live-state honesty: "live-state" means the deterministic fold of
   recorded ledger events, nothing more. Model states `feed: "none"`,
   `simulated: false`, `queue: "not_wired"`, and the latest recorded event
   timestamp + per-type event counts recomputed from the events. Glow/pulse
   animation is presentation only, labelled as such, disabled under
   `prefers-reduced-motion`; it is not activity and implies no worker.
3. Visual derivation (fixed formula, validator-recomputed): building
   `height_units = 1 + round(9 * candidate.correct_pass / candidate.n)`
   (1–10), `lit_windows = round(12 * candidate.correct_pass / candidate.n)`
   (0–12), `beacon = (folded outcome === "acquisition")`, colour class from
   evidence tier only (pilot vs promotion). Any other visual field, or a
   value off-formula → invalid.
4. Anti-fake-life allowlists: world/building/dock/district objects may
   contain only allowlisted keys. Extra keys (e.g. `agents`, `feed_events`,
   `status: "working"`, `last_active`, `mood`, `balance`, dock
   `connected: true`, `account`) → invalid. Dock status other than
   `not_connected`, dock `live` not false, or a gated action relabelled
   read / given a scope → invalid.
5. Tier honesty: pilot buildings keep PILOT label + not-promotion ceiling;
   promo1 keeps its custody label, retention pending, promotion none.
   `public_claim: false`, `live_write: false`, `promotion: "none"` at
   world level; anything else → invalid. Folded state must match the
   registry entry (outcome/retention/promotion); a folded promotion or
   retention-passed claim the registry lacks → invalid.
6. Zoom-ins: three city levels (overview, district, building with its
   4-event ledger timeline incl. entry hashes) and dock levels (ring,
   category, dock manifest detail: read scopes, read actions, gated
   actions with class). Zoom is view state only (hash routes, buttons,
   Esc/back, aria-live detail panel); it writes nothing, fetches nothing,
   stores nothing. No-JS fallback lists every building and dock statically.
7. Holographic theme reuses the connector catalog mock palette exactly:
   bg `#05070d`, orange `#ff4d00`, cyan `#00d4ff`, text `#e8f4ff`,
   muted `#8fb8cc`. No external refs, no fonts, `noindex, nofollow`.
   All interpolated text HTML-escaped; embedded JSON `</script>`-guarded.
8. Deterministic: rebuilding from the same sources yields byte-identical
   JSON + HTML (`--check`). `world_hash` = sha256 of canonical
   {source, live_state, summary, districts, buildings, docks,
   dock_categories, excluded}.
9. Ceiling, stated on the page: presentation projection of bounded-family
   records (46 pilot author-template + 1 promotion-tier custody, retention
   pending) and 39 unconnected connector manifests. Not a society of
   agents, not autonomy, not general intelligence, no live feed; adds no
   claim any record or manifest lacks.

## Pass bar

Builder emits 47 buildings / 188 ledger events / 39 docks from valid
sources; test suite passes including negative controls (fake activity/agent
injection, live-feed/simulated flips, dock connected/live flips, gated
relabel, dropped/extra/altered building or dock, altered event hash,
folded-state laundering, off-formula visual, inflated summary, source-hash
swap, excluded erased, pilot relabel, unrehashed tamper, markup injection
escaped — each mutated world must be rejected); `--check` clean; HTML
carries noindex, holographic palette, zoom hooks, and no
external/network/storage/OAuth references. Anything else is reported as
FAIL with receipts kept. Arena index is not modified by this arm.
