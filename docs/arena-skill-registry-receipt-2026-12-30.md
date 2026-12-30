# Receipt — Arena Verified Skill Registry (Phase 2 arm, local draft)

Prereg: `docs/arena-skill-registry-prereg-2026-12-30.md` (frozen before build).
Branch: `draft/arena-v1`. No public claim, merge, deploy, promotion, live
write, or new scoring. Indexes existing evidence; creates none.

## Result: PASS against prereg bar

- Registry: `app/arena-skill-registry.json` — 47 entries
  (41 cap + 5 compose + 1 promo; 46 pilot + 1 promotion-tier promo1),
  6 excluded records listed with reasons (incl. unscored promo2).
- registry_hash: `6c31cd6442c6f05c20e57a6699b90a0c1de542bf04ca6b9a58ff97f2f90ae6f8`
  (sha256 of canonical {summary, entries}; independently recomputed in
  Python — match; all 47 record/mechanism file hashes and ledger head
  hashes re-verified against disk — 0 mismatches).
- Builder (`scripts/arena-skill-registry.mjs`) recomputed per record:
  mechanism hash vs frozen record hash, full ledger entry-hash chain,
  state-vs-events projection, tier agreement, Phase 0 hash,
  negative-control rejection. All 47 OK; builder refuses to emit on any
  mismatch. `--check` verifies committed JSON is byte-identical to rebuild.
- Honest counts preserved: cap7 398/400, cap20 399/400, cap29 394/400
  (generator defects carried into entries), all other candidates 400/400,
  baselines 0/400, wrong-PASS 0 throughout, retention pending,
  promotion_state `none` on every entry.
- Validator (`app/arena-skill-registry.js`, pure) fails closed on tier
  laundering: pilot relabelled promotion, pilot ceiling/public/live/
  general-scope claims, pilot custody claim, promotion without custody
  gates, seed value present, faked retention, acquisition without
  baseline_lacked or with wrong-PASS, incoherent counts, unverified
  mechanism/chain, receipt-link swap, duplicates, summary mismatch,
  silent edit (registry_hash), live_write.

## Tests

- `node supabase/functions/_tests/node/arena-skill-registry.test.mjs`
  → 37 PASS (incl. 21 laundering/tamper negative controls).
- Regressions: arena-ledger 31/31, arena-proof-card 24/24, arena-promo1 11.
- `node scripts/arena-skill-registry.mjs --check` → OK.

## Ceiling

Pilot entries remain pilot: author-generated templates, bounded families,
not promotion-tier, not public. Promo1 remains a promotion-tier custody
claim for one bounded family, retention pending, promotion none.
"Verified" = hashes/chains recomputed at build time (integrity), not
secrecy, general intelligence, or promotion. Registry adds no claim any
record lacks. Any public/merge/deploy/promotion use is Terry's named tap.
