# Prereg — Arena Seasons + Leaderboard (Phase 3 arm, local draft)

Frozen: 2026-12-30T11:11:29-05:00, before building. Branch: `draft/arena-v1`.
Scope: local draft only. No public claim, no merge, no deploy, no promotion,
no live write, no real participants, no real scoring. Fixture data is synthetic
and labelled synthetic everywhere it appears.

## Question

Can Arena run time-boxed Seasons with a leaderboard such that (a) rank is
computed only from checker-verified outcome receipts under rules frozen at
season open, (b) engagement (views, likes, votes, streaks, shares, time,
follows) can never enter, alter, or be read as capability evidence, and
(c) the obvious gaming strategies fail closed or are capped to worthlessness?

## The wall (fixed in advance, non-negotiable)

1. **Engagement is never capability evidence.** Engagement events live in a
   separate ledger with `capability_evidence: false` on every record and
   summary. The scoring function accepts an allowlist of event types only
   (`verified_pass`, `verified_fail`, `abstain`); any engagement-typed or
   unknown-typed event in scoring input is rejected, not ignored.
2. **Rank is not a capability claim.** Every leaderboard carries a mandatory
   ceiling: rank orders participation over verified receipts inside one
   season under frozen rules; selection effects, volume, and caps mean rank
   does not measure general capability, licenses no promotion, and is not
   comparable across seasons or tiers. Validator rejects a board without it.
3. **Tier separation.** Pilot-tier and promotion-tier receipts rank on
   separate boards, never merged, never summed. A board is exactly one tier.
4. **No direct learning.** Nothing here feeds training, routing, skill
   registry, or promotion. `live_write: false`, `promotion_eligible: false`,
   `training_eligible: false` on season, board, and every entry.

## Rules fixed in advance

5. **Frozen rules.** Season rules (point weights per difficulty, caps,
   penalties, window) are hashed (canonical JSON + sha256) at creation;
   scoring recomputes the hash and refuses on mismatch. Mid-season rule
   change = new season, never an edit.
6. **Receipt-bound points.** Points require a receipt: `receipt_hash`
   (sha256 hex), `capability_id`, `instance_hash`, checker verdict matching
   event type. No receipt, no points — self-reported wins score zero by
   rejection.
7. **Anti-gaming, each with a test:**
   - Replay: duplicate `event_id` rejected.
   - Instance farming: same `(identity, instance_hash)` counts once.
   - Volume farming: per-identity daily point cap + diminishing returns
     (sqrt scaling on repeated same-capability passes within a day).
   - Sybil/collusion spread: an instance solved by many identities yields
     diminishing global factor per additional identity; identity is a
     pseudonymous hash, PII-shaped ids rejected.
   - Wrong-PASS / guess farming: `verified_fail` subtracts; net score floors
     at 0 but fail count stays visible and breaks ties against the farmer.
   - Abstain farming: abstains earn 0 and cannot raise rank; completion is
     reported separately, never blended into score.
   - Backdating / late entry: events outside `[starts_at, ends_at]` by
     received-at timestamp rejected; claimed-vs-received skew beyond bound
     rejected. Frozen season accepts nothing.
   - Engagement injection: likes/views/votes/streaks in scoring input, or
     engagement fields smuggled onto a verified event, rejected.
   - Tier laundering: pilot receipt on promotion board (or vice versa)
     rejected; merged-tier board invalid.
   - Rules tamper, chain tamper: hash-chained event log; any mutation
     breaks verification.
8. **Deterministic ranking.** Sort: score desc, wrong/fail count asc,
   earliest time reaching final score, identity hash asc. No randomness,
   no insertion-order dependence: shuffled input → identical board.
9. **Season lifecycle.** `draft → open → closed → frozen`; illegal
   transitions rejected; closing freezes the board hash; a frozen board
   re-derives byte-identically from its event log.

## Pass bar

Test suite passes including every anti-gaming negative control above;
synthetic demo board builds deterministically (`--check` clean); engagement
summary provably cannot alter any score (test: same receipts ± engagement
flood → identical board hash). Anything else reported as FAIL, receipts kept.
