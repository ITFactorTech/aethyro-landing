# Aethyro Institute — preregistration (2026-12-30)

Draft/mock only. No public, live, merge, deploy, keys, enrollment, or
publication. Original site and content/draft/* untouched.

## Design
Prestigious technical university inside the living world: 5 schools,
faculty split proposer/verifier/adversary with separated custody (no
self-grading), admissions/graduation/tenure gates earned by verified
evidence, research loop quarantine intake -> hypothesis hash-commit ->
preregistration -> experiment -> adversarial review -> publish
(positive AND negative results), publication surfaces papers /
newsletter / tech news / blog / forum, all draft_not_wired.

## Gates (fixed before code)
- G1 model public_claim=false live_write=false simulated=false
  promotion=none feed=none; every surface draft_not_wired live=false.
- G2 council validator: proposer/verifier/adversary distinct ids;
  any overlap (self-grading) denied.
- G3 admissions: verified capability + wrong_pass=0 required.
- G4 graduation: fresh unseen n>=200, wrong_pass=0, retention passed.
- G5 tenure: graduation + 30d retention + adversarial review passed.
- G6 research transitions fail-closed: no experiment before prereg,
  no publish before adversarial review, hypothesis hash required.
- G7 negative results publishable on same terms as positive.
- G8 counts honest: papers_published=0, students_enrolled=0,
  faculty_appointed=0 in draft; no invented people/papers.
- G9 validator rejects rehashed mutations: live flag, public claim,
  invented counts, self-grading council, publish-without-review.
- G10 UI holographic theme colours exact, noindex, zero external
  resources, reduced-motion, mobile overflow guarded.
