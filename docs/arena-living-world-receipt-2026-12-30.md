# Receipt — Arena Living World live-state layer + city zoom-ins + connector docks (local draft)

Date: 2026-12-30. Branch: `draft/arena-v1`. Prereg frozen before build:
`docs/arena-living-world-prereg-2026-12-30.md`
(sha256 8c8875d176e633b80e69ca5ddeb8d557bf9d72e29452e5cca671582574c30f34).
No public claim, no merge, no deploy, no promotion, no live write, no
keys/OAuth, no network, no new scoring. Other arms' untracked files in the
tree were not touched. Arena index not modified by this arm.

## What was built

A holographic city whose state is a deterministic fold of recorded ledger
events, with zoom-ins and a connector dock ring:

- `app/arena-living-world.js` — pure projector/validator/renderer
  (sha256 f69805fd62b1deeeda62e9bc51094b16109aeac15911041bff591b0efe2a6006).
  Each building's state is replayed through `app/arena-ledger.js`: hash
  chain re-verified (prev_hash linkage + entry_hash recomputation), every
  transition re-validated on its prefix, final state folded with
  `project`. Visuals are a fixed formula over candidate counts
  (height 1–10, lit windows 0–12, beacon = folded acquisition, colour =
  tier). Renderer emits the holographic page (catalog palette exact:
  `#05070d` / `#ff4d00` / `#00d4ff` / `#e8f4ff` / `#8fb8cc`) with
  overview → district → building (ledger timeline) and dock-ring →
  category → dock zoom-ins via hash routes/buttons/Esc, aria-live detail
  panel, noscript static lists, reduced-motion support. Zoom is view
  state only: no fetch, no storage, no writes, no sign-in links.
- `app/arena-living-world.json` — world model
  (sha256 a49f1d50e8d1381d62af21ad0bf821abb7058ccfb9c5e8fa0e87805fa29eb78c)
- `app/arena-living-world.html` — generated page, `noindex, nofollow`,
  no external refs (sha256
  698ee73039e18882c9b740007263d6f3807c2081c3f7c99591f8b2438f0f2b98)
- `scripts/arena-living-world.mjs` — builder, fail-closed on invalid
  registry/catalog/record chain/world, `--check` byte-identity
  (sha256 547cf62413f5885a3447f8c406af3c3b25cbc7150ec8e8f9ab53c6488a494da7)
- `scripts/arena-living-world-test.mjs` — tests
  (sha256 9e676067f281a16035ee76d9152bfa8206229a8d9480b6f301bc7da932f77d95)

## Numbers (from builder + test output, 2026-12-30)

- Buildings: 47 = 46 pilot + 1 promotion (promo1); districts cap 41 /
  compose 5 / promo 1. Excluded 6 registry records listed as excluded,
  never rendered as buildings.
- Ledger events folded: 188 (47 each of CAPABILITY_CANDIDATE_RECORDED,
  BASELINE_EVALUATED, CANDIDATE_EVALUATED, CAPABILITY_OUTCOME_ASSIGNED);
  district events cap 164 / compose 20 / promo 4. Every building folds to
  recorded, baseline_lacked → candidate_acquired, outcome acquisition,
  retention pending, promotion none, 4 events applied. Latest recorded
  event timestamp: 2026-12-30T10:57:00-05:00.
- Live-state honesty: `feed: "none"`, `simulated: false`,
  `queue: "not_wired"`; glow/pulse labelled presentation only.
- Connector docks: 39 manifests, 7 categories (build 8, business 6,
  design 3, knowledge 5, social 5, terminals 4, work 8), all
  `not_connected`, `live: false`, per-user; gated write/public/spend
  actions keep null scope in the source manifests.
- Source registry_hash:
  6c31cd6442c6f05c20e57a6699b90a0c1de542bf04ca6b9a58ff97f2f90ae6f8
  (registry and catalog re-validated by their own validators before
  projection). world_hash:
  cdb167b31015a012eeb761e6e2398eac9dd8d4b4a77e7f816afe0e77a51edf54
- Builder `--check`: json=true html=true (byte-identical rebuild).
- Tests: **73 pass, 0 fail** — including negative controls, each rejected:
  invented agents, activity feed, live-feed/simulated/wired-queue flips,
  building `status`/`last_active`/`balance`, state `mood`, visual
  `glow_level`, dock connected/live/account, gated relabelled read, gated
  scope injection, pilot→promotion relabel, pilot label stripped,
  public/live/promotion flips, folded-promotion laundering,
  retention-passed claim, off-formula visual, beacon without acquisition,
  dropped/extra/duplicate building, altered event hash/summary, inflated
  summary/live-state/district counts, source-hash swap, excluded erased,
  dock dropped/scope-widened, outcome swapped vs fold, raw unrehashed
  tamper, markup injection (escaped); tampered record chain and missing
  record refuse projection (fail closed).
- Regression: all 16 `scripts/arena-*-test.mjs` files pass (adversarial
  council 34, village 48, build-a-quest 71, challenge-mode 43, connectors
  catalog 42, phaseb 32, connectors 28, index 62, living-world 73,
  organic-activation 52, organic-intake 68, promo1-proof-card 63, promo4
  44, proof-cards 122, seasons 44, specificity gate PASS).

## Honest ceiling

Presentation projection of bounded-family records (46 pilot
author-template + 1 promotion-tier custody, retention pending) and 39
unconnected connector manifests. "Living" is the fold of recorded events
plus presentation glow — there is no live feed, no agent, no activity,
and no connected account, and the page says so. Not autonomy, not general
intelligence; adds no claim any record or manifest lacks. Wiring a real
feed/queue, connecting any dock, adding this surface to the Arena index,
and any public surface remain separate Terry taps.
