import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildRegistry } from '../../../../scripts/arena-skill-registry.mjs';
const require = createRequire(import.meta.url);
const reg = require('../../../../app/arena-skill-registry.js');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const clone = (v) => JSON.parse(JSON.stringify(v));
// Rehash after mutation so the semantic gate, not the hash gate, is tested.
const rehash = (r) => { r.registry_hash = reg.registryHash(r); return r; };
const rejected = (r, code, m) => {
  const v = reg.validateRegistry(r);
  ok(!v.valid && v.problems.some((p) => p.includes(code)), `${m} (got: ${v.problems.join(',')})`);
};

const { reg: built, problems } = buildRegistry();
ok(problems.length === 0, 'builder problems empty: ' + problems.join(','));
const v = reg.validateRegistry(built);
ok(v.valid, 'built registry valid: ' + v.problems.join(','));
ok(built.summary.total === 53 && built.summary.by_tier.pilot === 46 &&
   built.summary.by_tier.promotion === 7, '53 = 46 pilot + 7 promotion');
ok(built.summary.by_kind.cap === 41 && built.summary.by_kind.compose === 5 &&
   built.summary.by_kind.promo === 7, '41 cap + 5 compose + 7 promo');
ok(built.entries.every((e) => e.promotion_state === 'none' && e.live_write === false &&
   e.public_claim === false && e.retention_status === 'pending'), 'none promoted/public/live, retention pending');
ok(built.entries.every((e) => e.record.chain_recomputed_ok && e.mechanism.verified_current_file),
   'all chains + mechanism hashes recomputed OK');
ok(new Set(built.entries.map((e) => e.capability_id)).size === 53, 'ids unique');
// Honest counts preserved, not rounded up to 400.
const byId = Object.fromEntries(built.entries.map((e) => [e.capability_id, e]));
ok(byId['arena.cap7.geometry'].candidate.counts.fully_completed === 398, 'cap7 398 kept');
ok(byId['arena.cap20.linear_inequalities'].candidate.counts.fully_completed === 399, 'cap20 399 kept');
ok(byId['arena.cap29.algorithms_complexity'].candidate.counts.fully_completed === 394, 'cap29 394 kept');
ok(byId['arena.cap29.algorithms_complexity'].candidate.generator_defect, 'cap29 defect disclosed');
// Promo1 custody present, no seed value anywhere in the registry.
const promo = byId['arena.promo1.two_step_percent'];
ok(promo.evidence_tier === 'promotion' && promo.custody.reveal_verified &&
   promo.custody.seed_seen_by_mira === false && promo.custody.commitments_match, 'promo1 custody gates');
ok(!/"seed"\s*:/.test(JSON.stringify(built)), 'no seed value in registry');
ok(built.excluded.length === 5 && !built.excluded.some((x) => x.file.includes('promo')),
   'excluded listed, no promo excluded (promo1-5 scored)');
// Committed file is byte-identical to a rebuild (deterministic).
const committed = fs.readFileSync(fileURLToPath(new URL('../../../../app/arena-skill-registry.json', import.meta.url)), 'utf8');
ok(committed === JSON.stringify(built, null, 1) + '\n', 'committed registry matches rebuild');
const script = fileURLToPath(new URL('../../../../scripts/arena-skill-registry.mjs', import.meta.url));
ok(/check: OK/.test(execFileSync(process.execPath, [script, '--check'], { encoding: 'utf8' })), '--check CLI OK');

// --- Tier-laundering / tamper negative controls: every one must reject ---
let r = clone(built); r.entries[0].evidence_tier = 'promotion'; // pilot relabelled
rejected(rehash(r), 'promotion_custody_missing', 'pilot relabelled promotion rejected');
r = clone(built); r.entries[0].ceiling = 'verified general intelligence, promotion-tier';
rejected(rehash(r), 'pilot_ceiling_missing_not_promotion', 'pilot ceiling laundering rejected');
r = clone(built); r.entries[0].public_claim = true;
rejected(rehash(r), 'public_claim_not_false', 'public claim rejected');
r = clone(built); r.entries[0].promotion_state = 'live';
rejected(rehash(r), 'promotion_state_not_none', 'live promotion rejected');
r = clone(built); r.entries[0].retention_status = 'retained_30d';
rejected(rehash(r), 'retention_status_not_pending', 'faked retention rejected');
r = clone(built); r.entries[0].claim_scope = 'general_intelligence';
rejected(rehash(r), 'claim_scope_not_bounded', 'general-intelligence scope rejected');
r = clone(built); r.entries[0].custody = { option: 'terry_held_seed' };
rejected(rehash(r), 'pilot_with_custody_claim', 'pilot custody claim rejected');
r = clone(built); const p1 = r.entries.find((e) => e.evidence_tier === 'promotion');
p1.custody.seed_seen_by_mira = true;
rejected(rehash(r), 'promotion_seed_seen_by_mira', 'seed-seen promotion rejected');
r = clone(built); r.entries.find((e) => e.evidence_tier === 'promotion').custody.reveal_verified = false;
rejected(rehash(r), 'promotion_reveal_not_verified', 'unverified reveal rejected');
r = clone(built); r.entries.find((e) => e.evidence_tier === 'promotion').custody.seed = 'x';
rejected(rehash(r), 'promotion_seed_value_present', 'seed value in registry rejected');
r = clone(built); r.entries[0].candidate.counts.wrong_pass = 1;
rejected(rehash(r), 'acquisition_with_wrong_pass', 'wrong-PASS acquisition rejected');
r = clone(built); r.entries[0].baseline.determination = 'baseline_possessed';
rejected(rehash(r), 'acquisition_without_baseline_lacked', 'acquisition without lacked baseline rejected');
r = clone(built); r.entries[0].candidate.counts.fully_completed = 401;
rejected(rehash(r), 'counts_incoherent', 'counts above n rejected');
r = clone(built); r.entries[0].mechanism.verified_current_file = false;
rejected(rehash(r), 'mechanism_not_verified', 'unverified mechanism rejected');
r = clone(built); r.entries[0].record.chain_recomputed_ok = false;
rejected(rehash(r), 'chain_not_recomputed_ok', 'broken chain rejected');
r = clone(built); r.entries[0].receipts.record = 'app/somewhere-else.json';
rejected(rehash(r), 'receipt_links_mismatch', 'receipt link swap rejected');
r = clone(built); r.entries.push(clone(r.entries[0])); r.summary.total = 48; r.summary.by_tier.pilot = 47; r.summary.by_kind.cap = 42;
rejected(rehash(r), 'duplicate', 'duplicate entry rejected');
r = clone(built); r.summary.by_tier = { pilot: 0, promotion: 47 };
rejected(rehash(r), 'summary_by_tier_mismatch', 'summary tier laundering rejected');
r = clone(built); r.entries[0].candidate.counts.fully_completed = 399; // silent edit, no rehash
rejected(r, 'registry_hash_mismatch', 'silent edit caught by registry hash');
r = clone(built); r.live_write = true;
rejected(rehash(r), 'registry_live_write_not_false', 'live_write registry rejected');
ok(!reg.validateRegistry(null).valid && !reg.validateRegistry({}).valid, 'empty registry fails closed');
console.log(`arena-skill-registry: ${pass} PASS`);
