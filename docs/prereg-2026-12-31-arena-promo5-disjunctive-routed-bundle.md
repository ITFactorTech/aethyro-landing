# Preregistration — Arena Promo5 disjunctive routed bundle + organic capability engine (2026-12-31)

Written before candidate code. Draft only; no merge/deploy/public/promotion
without Terry's named tap. $0, no LLM/network in candidate/scorer.

## Family
`arena.promo5.disjunctive_routed_bundle`
Text form: `A AND B AND C OR D AND E AND F` — two conjunction branches
joined by OR (AND binds tighter). Exactly 6 subclaims: exactly 2 promo3
learned-dependent-induction subclaims (one per branch, position sampled)
+ 4 subclaims from distinct families of the 8 distant families
(cap18, cap21, cap22, cap33, cap36, cap38, cap39, cap41), subset/order
sampled. This is harder than Promo4: 6 routed subclaims (vs 4), 2
inductions (vs 1), and non-monotone branch logic — a faulty subclaim no
longer decides the bundle; the other branch can still carry it, and a
bundle is inconsistent only when BOTH branches contain a fault.

Consistent tasks (50%): branch pattern sampled — both branches clean,
left only clean, or right only clean (faults 1–3 in the dirty branch).
Inconsistent tasks (50%): each branch carries 1–3 faults.
Forms: T0 symbolic, T1 verbal transfer (frozen family generators).

## Systems
- Baseline: `app/arena-promo4.js` (frozen). It splits on AND into 6 parts
  (middle part contains OR) and abstains: not exactly 4 parts.
- Candidate: `app/arena-promo5.js`. Routes each subclaim through Promo4's
  frozen registry router (`routeSubclaim`: 0 deciders ABSTAIN, 1 decides,
  >1 ABSTAIN+conflict). Branch verdict: REJECT if any subclaim REJECTs,
  ANSWER iff all ANSWER, else ABSTAIN. Bundle: ANSWER iff any branch
  ANSWERs; REJECT iff both branches REJECT; else ABSTAIN (Kleene
  three-valued, fail-closed — never majority, never guess). Non-bundle
  text delegates to Promo4 unchanged (superset). Bundle-shaped text that
  is not exactly 3-AND-OR-3 abstains, no delegation. live_write=false.

## Arms / gates (Phase 0 T_cap, no averaging)
baseline n=400 T0 (expect baseline_lacked), candidate n=400 T0,
transfer n=200 T1, retention_immediate n=200 T0; retention
24h/7d/30d n=200 each, fresh Terry-held seed each, wall-clock after
scoring — checkpoints never block other work (Terry, 2026-12-31).
T_cap floors fully_completed/correct_pass 0.90, completion/coverage
0.95; ceilings wrong_pass 0.01 (inconclusive-descriptive at n=200,
preregistered), abstention 0.05. Budget 1200 scoring tasks, repeats 0.

## Custody
Terry-held seed only, saved as **arena promo5 scoring seed** before
generation is revealed; Mira receives commitment only, then output JSON
only. Context `arena.promo5.disjunctive_routed_bundle:scoring-v1`
(retention contexts likewise). Seed via env `ARENA_PROMO5_SEED`, never
argv/printed/stored; reveal verified before any task generation.
Dummy rehearsal seed is burned, disclosed in receipt, never for scoring.

## Organic capability engine (same build, separate claim: none)
Real-problem flow ready: hash-commit first (Terry), reveal, fail-closed
screening, checker of record = Promo5 candidate, ABSTAIN → deficit
candidate only. Deficit detector clusters hash-only ledger entries by
shape/checker-kind, reports clusters at >=3 (candidate) and >=10
(quest-eligible, human review), never trains/tunes, submitted sets
burned for promotion, counts toward no n. `organic_new` stays 0 until
a real attested prior-committed Terry submission is processed.
Synthetic fixtures are labelled and can never increment organic_new.

## Ceiling
Bounded deterministic family (routing + branch logic over verified
subclaim families + induction). Not general intelligence, no public
claim, no live promotion, no router swap. Promotion: separate Terry tap
after retention evidence.
