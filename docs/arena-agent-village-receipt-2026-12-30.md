# Receipt — Arena Agent Village draft (Phase 3 arm, local draft)

Date: 2026-12-30. Branch: `draft/arena-v1`. Prereg frozen before build:
`docs/arena-agent-village-prereg-2026-12-30.md`
(sha256 3de3367acd227ae9e3387391756932eb5c685f22332838b8c917637cf65109cf).
No public claim, no merge, no deploy, no promotion, no live write, no new
scoring. Other arms' untracked files in the tree were not touched.

## What was built

Read-only presentation projection of the verified skill registry — one plot
per registry entry, fields copied exactly, nothing invented:

- `app/arena-agent-village.js` — pure projector/validator/renderer
  (sha256 789ec1f296dccd1e3ffaa4e308fb99622f81f7c094b2d040844fd0a08ed31b24)
- `app/arena-agent-village.json` — village model
  (sha256 cba33c5b45658807a9ac37d528febf49d57f9c3f7f70a2357953bca47493b60e)
- `app/arena-agent-village.html` — static page, `noindex, nofollow`, no
  scripts, no external refs (sha256
  1af203e7cab0451d5d824784b226c6a9807fadd81f385acbc187974e849096bf)
- `scripts/arena-agent-village.mjs` — builder, fail-closed on invalid
  registry/village, `--check` byte-identity
  (sha256 e246f8da9c2411a43be684a91327c374e7354362701d27ca178f4e39ad230dc4)
- `scripts/arena-agent-village-test.mjs` — tests
  (sha256 cae5d3394813c03ad8e21ed1ee4ff3825d7df3a422af3724d402b0eb66668d05)

## Numbers (from builder + test output, 2026-12-30)

- Source registry_hash:
  6c31cd6442c6f05c20e57a6699b90a0c1de542bf04ca6b9a58ff97f2f90ae6f8
  (registry re-validated by its own validator before projection: valid)
- Plots: 47 = 46 pilot + 1 promotion (promo1); kinds cap 41 / compose 5 /
  promo 1. Excluded 6 records listed as excluded, never rendered as plots.
- Agents: 0 (registry holds no agent identities; none invented).
  Activity events: 0; live=false, simulated=false, queue=not_wired.
- Retention pending on all 47; promotion none; public_claim=false;
  live_write=false.
- village_hash:
  f3a1e86c9b16548209dab52a6c9f7559c33993a6c23f8becea212b78d4ca66c3
- Builder `--check`: json=true html=true (byte-identical rebuild).
- Tests: **48 pass, 0 fail** — including negative controls, each rejected:
  invented agent, fake activity event, live/simulated flips, wired-queue
  claim, plot `status`/`last_active`/`balance` injection, village `feed`
  key, pilot→promotion relabel, pilot label stripped, public/live/promotion
  flips, retention-passed claim, dropped/extra/duplicate plot, inflated
  counts, altered mechanism hash, source-hash swap, excluded erased,
  summary inflated, unrehashed tamper, HTML markup injection (escaped).

## Honest ceiling

Presentation layer over bounded-family records (46 pilot author-template +
1 promotion-tier custody, retention pending). Not a society of agents, not
autonomy, not general intelligence; adds no claim any record lacks. The
design's second prerequisite (first genuinely organic task through
quarantine) is still unmet, so this draft deliberately has no queue, no
residents, and no activity to show — empty is shown as empty. Any wiring
of identity/queue/reputation, and any public surface, remains a separate
Terry tap.
