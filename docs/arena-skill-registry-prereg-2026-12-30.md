# Prereg — Arena Verified Skill Registry (Phase 2 arm, local draft)

Frozen: 2026-12-30T11:09:56-05:00, before building. Branch: `draft/arena-v1`.
Scope: local draft only. No public claim, no merge, no deploy, no promotion,
no live write, no new capability scoring. This arm indexes existing evidence;
it creates none.

## Question

Can one registry list every Arena capability record with its evidence tier,
hashes, and receipt links, such that no entry can be read as claiming more
than its record supports (tier laundering), and any tampering fails closed?

## Population (fixed before build)

Exactly 47 entries: cap1–cap41 (41 pilot), compose1–compose5 (5 pilot),
promo1 (1 promotion-tier custody). Excluded, listed in the registry, never
rendered as skills: capture-audit, custody-rehearsal, ledger-audit,
multidecider, specificity (not capability-acquisition records), and promo2
(preregistered, unscored — no record exists).

## Rules fixed in advance

1. Tier is derived from the record's own events (candidate + outcome must
   agree), never from outcome, counts, or registry prose. Pilot stays pilot
   however clean the counts; promotion requires the full custody gate
   (commitments match across events, reveal_verified, seed_seen_by_mira
   false, scoring run) or the entry is invalid.
2. Every entry carries: capability_id, kind, evidence_tier, tier_label,
   outcome, actual baseline/candidate/transfer/retention-immediate counts
   (as recorded — including the known non-400 candidates cap7 398/400,
   cap20 399/400, cap29 394/400 with generator defects), mechanism
   path+sha256, record path+file sha256+ledger head hash, threshold_ref,
   ceiling, retention_status, promotion_state, receipt links.
3. Builder independently recomputes, per record: mechanism file hash vs the
   hash frozen in the record; ledger entry-hash chain (canonical JSON +
   sha256, prev_hash linkage); state projection fields vs events;
   negative-control rejection present. Any mismatch → builder refuses to
   emit (fail closed, no partial registry).
4. Validator (pure, no fs) rejects, with named problems: duplicate ids;
   unknown/missing tier; pilot entry claiming promotion/public/live/
   general-intelligence scope; promotion entry missing any custody gate;
   any promotion_state other than `none` (this registry's scope);
   retention claimed passed while record says pending; acquisition without
   baseline_lacked + candidate_acquired; wrong_pass > 0 under an
   acquisition claim; counts out of bounds; malformed/missing hashes;
   chain or mechanism verification false; missing ceiling or, for pilot,
   a ceiling that does not state not-promotion-tier; live_write true;
   summary counts or registry_hash not matching entries.
5. Registry is deterministic: rebuilding from the same records yields
   byte-identical JSON (`--check` mode verifies the committed file).
   registry_hash = sha256 of canonical {summary, entries}.
6. Ceiling, stated in the registry itself: pilot = author-generated
   templates, bounded family, not promotion-tier, not a public claim;
   promo1 = promotion-tier custody claim for one bounded family, retention
   pending, promotion none. Registry adds no claim any record lacks.
   "Verified" in the name means hashes/chain recomputed at build time —
   integrity, not secrecy, not general intelligence.

## Pass bar

Builder emits 47 entries (46 pilot + 1 promotion), all chain/mechanism
recomputations OK; test suite passes including tamper/laundering negative
controls (each mutated registry must be rejected); `--check` clean.
Anything else is reported as FAIL with receipts kept.
