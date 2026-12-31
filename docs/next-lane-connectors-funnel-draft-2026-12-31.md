# Next lane draft — connectors pilot + funnel (2026-12-31)

Draft only, $0, live_write=false. Retention checkpoints never block this lane.

## A. Connectors live pilot (GitHub first)
Per-user OAuth only, Terry's account never shared backend. Minimal read scopes `read:user, repo:status, read:org`; write scopes rejected; governor reads auto / writes queue / spend+public deny; quarantine inbound/outbound fail-closed; hash ledger every invoke. Existing Phase A/B + 39-catalog mock is the base; `app/arena-next-lane.js` gate validates pilot shape (tests in `scripts/arena-next-lane-test.mjs`).
Sequence: 1) register GitHub OAuth app (Terry tap) 2) production vault/KMS + callbacks + RLS (tap) 3) Terry-only real read pilot, receipt counts only 4) second user pilot 5) Notion, then Slack/Figma/LinkedIn same pattern. No write pilot without separate tap.

## B. Funnel fix (checkout completion leak)
Evidence: Dec 28, 144/147 expired pre-payment; settlement proven by $4 smoke. Hypothesis account-wall intent decay — instrument before crediting any fix.
Steps/events: guest_trial_start → guest_task_complete → signup_start → signup_complete → pack_click → checkout_start → payment_attempt → credits_granted (`funnelCheck` validates order/no duplicates). Guest trial earns signup, pack intent carried through, price single-source pack-config, no dark patterns.
Gates: instrumentation coverage ≥95% of sessions, credit-grant tolerance 0, A/B preregistered (underpowered at ~1,139/arm noted overnight — do not claim lift below power).
Taps: guest allowance N, analytics vendor/egress, pricing/Stripe changes, deploy.

## Order of work (complete, no waiting)
1. Funnel instrumentation draft + GitHub pilot wiring draft in parallel lanes (no shared files).
2. Terry taps OAuth registration + guest N.
3. Pilot receipts, then merge/deploy tap.
