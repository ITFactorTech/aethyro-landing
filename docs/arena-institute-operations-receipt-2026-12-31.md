# Aethyro Institute Operations — receipt (2026-12-31)

Draft/mock only on `draft/holographic-site-20261230`. No live/public/merge/deploy/keys/
enrollment/appointments/publication/money. `content/draft/*` untouched.
Prereg: `docs/arena-institute-operations-prereg-2026-12-31.md` (gates fixed before build).

## Built
- Operations calendar: 4 terms x 7 sequential phases (admissions window -> instruction ->
  lab rotations -> sealed exams -> adversarial review -> commencement -> retention
  checkpoints), term-relative weeks only, 0 events held.
- Admissions cycle state machine: inquiry -> application -> evidence-review ->
  adversarial-check -> human-review -> decision -> enrollment; skip denied, decision needs
  verified capability + wrong-PASS 0 + human review, enrollment gated Terry tap.
- Course delivery: 40 catalog courses, 0 taught/sessions/instructors; modes
  lecture/lab/seminar/studio; fresh-unseen assessment; engagement never a grade.
- Lab scheduling: 6 labs, 0 bookings/occupants; preregistration + separated council +
  non-overlapping slot, conflicts denied.
- Journal peer review: 4 journals, 8-stage workflow quarantine-first, author!=reviewer!=
  adversary, no decision before adversarial review, publish gated Terry tap; 0 submissions.
- Conference proceedings: 3 conferences, proof card + adversarial review, no
  pay-to-present, hash-chained proceedings design; 0 talks/proceedings, public false.
- Alumni/endowment ledger: append-only hash-chain design, genesis empty, 0 entries/
  alumni/balance; credits only verified work, spend denied Terry tap, alumni degree+retention.
- Living-world integration: 7 hash/count-only signals, all live false, feed none,
  simulated false; private text/applications/reviews/balances never on world.
- Holographic UI `app/arena-institute-operations.html`: 8 tabs, theme exact
  #05070d/#ff4d00/#00d4ff, noindex, zero external resources, reduced-motion.
- Model `app/arena-institute-operations.js` + generated `.json`,
  hash `794b5969ab7d4d89242dc2e4def248b9a64ccaee907caaf2933aba6500cbb3e7`.

## Tests
- institute-operations **52/52 PASS** incl. 12 rehashed mutation rejections (live term,
  invented enrolled/booking/submission/talks/ledger/balance/alumni, public journal,
  shortened admissions stages, world signal value/live).
- Prior suites still green: institute 34/34, campus 31/31, detail 32/32, divisions 32/32,
  living-world 73/73, world-surfaces 46/46.
- No screenshot claim (no headless browser verification this arm).

## Ceiling / gated next (Terry taps)
Operations structure to run like MIT/Caltech is drafted; nothing has run. Opening a term,
enrollment, appointments, first course/lab booking/submission/publication, money,
merge/deploy, public launch each remain Terry's named tap. Retention scoring later
2026-12-31 remains the first real academic event.
