// Tests for Promo1 promotion-tier Proof Card rendering.
// Prereg: prereg-2026-12-30-arena-promo1-proof-card.md (rules 1-6).
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const pc = require('../app/arena-proof-card.js');
const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const load = f => JSON.parse(fs.readFileSync(path.join(appDir, f), 'utf8'));
const clone = o => JSON.parse(JSON.stringify(o));

let n = 0, fail = 0;
function ok(cond, label) { n++; if (!cond) { fail++; console.error('FAIL: ' + label); } }
function has(s, sub, label) { ok(typeof s === 'string' && s.includes(sub), label + ' (missing: ' + sub + ')'); }

const record = load('arena-promo1-record.json');
const m = pc.model(record);
const html = pc.renderHtml(record);
const text = pc.renderText(record);

// Rule 4: exact counts from record
ok(m.valid && m.claim_allowed, 'promo1 valid + claim allowed');
ok(m.tier === 'promotion' && m.outcome === 'acquisition', 'tier/outcome');
ok(m.baseline.counts.fully_completed === 0 && m.baseline.counts.n === 400 &&
   m.baseline.counts.abstained === 400 && m.baseline.counts.wrong_pass === 0, 'baseline 0/400');
ok(m.candidate.counts.fully_completed === 400 && m.candidate.counts.n === 400 &&
   m.candidate.counts.wrong_pass === 0 && m.candidate.counts.abstained === 0, 'candidate 400/400');
ok(m.candidate.transfer.fully_completed === 200 && m.candidate.transfer.n === 200 &&
   m.candidate.transfer.wrong_pass === 0, 'transfer 200/200');
ok(m.candidate.retention_immediate.fully_completed === 200 &&
   m.candidate.retention_immediate.n === 200 &&
   m.candidate.retention_immediate.wrong_pass === 0, 'retention-immediate 200/200');
has(html, '0/400 fully completed, wrong-PASS 0, abstained 400', 'html baseline counts');
has(html, '400/400 fully completed, wrong-PASS 0, abstained 0', 'html candidate counts');
has(html, 'inconclusive at n=200', 'n=200 inconclusive note rendered');
ok(m.retention_status === 'pending' && m.promotion_state === 'none', 'retention pending, promotion none');
has(html, 'not passed, not faked', 'retention honesty');
has(html, 'promotion-tier custody claim, bounded deterministic family', 'ceiling verbatim');
has(html, 'not general intelligence, no public claim, no live promotion', 'ceiling limits');
ok(m.ledger.events === 4 && m.ledger.chain_ok, 'ledger 4 events chain ok');
has(html, '7652732e345bfd0f0095aace0a234bbcdb4d00d7402f40a1d724d57e5b621e1f', 'head hash');
has(html, 'hash chain only — integrity, not secrecy, not promotion', 'chain qualified');
has(html, 'rejected and audit-streamed', 'negative control');

// Rules 1-2: custody story, qualified verified only
has(m.tier_label, 'PROMOTION TIER — Terry-held seed custody', 'tier label custody');
has(m.tier_label, 'not public, promotion: none', 'tier label not public/none');
ok(m.custody.option === 'terry_held_seed', 'custody option');
ok(m.custody.seed_commitment ===
   '4e3a281b28d133cb36a06621c59136ddeebab5ecb4e16f4ff466e7ac7cc9ae42', 'commitment exact');
ok(m.custody.reveal_verified === true && m.custody.seed_seen_by_mira === false &&
   m.custody.commitments_match === true && m.custody.scoring_run === true, 'custody facts');
has(html, '4e3a281b28d133cb36a06621c59136ddeebab5ecb4e16f4ff466e7ac7cc9ae42', 'html commitment');
has(html, 'seed_seen_by_mira=false', 'html seed not seen');
has(html, 'run locally by terry', 'html local scoring');
has(html, 'reveal_verified', 'html reveal_verified field');
ok(!/\bVERIFIED\b/.test(html) && !/\bVERIFIED\b/.test(text), 'no unqualified VERIFIED badge');
// every "verified" occurrence sits in a qualified context
for (const s of [html, text]) {
  for (const match of s.matchAll(/verified/gi)) {
    const ctx = s.slice(Math.max(0, match.index - 60), match.index + 20).toLowerCase();
    ok(/reveal|manifest|hashes re-|commitment/.test(ctx),
       'verified qualified in context: ...' + ctx.slice(-50));
  }
}
ok(!('seed' in m.custody) && !JSON.stringify(m).includes('"seed":'), 'no seed value in model');

// Rule 3: defects disclosed
const kinds = m.disclosures.map(d => d.kind);
ok(kinds.includes('lost_seed_commitment_superseded'), 'lost-seed disclosure present');
ok(kinds.includes('windows_entry_guard_defect'), 'windows guard disclosure present');
const win = m.disclosures.find(d => d.kind === 'windows_entry_guard_defect');
ok(win.occurrences === 3, 'windows defect deduplicated, occurrences=3');
has(html, 'c7df0bb825686338f648eb5c715c7545dfb06c1a67ad6b917f80eff8ebaa3a51', 'original commitment shown');
has(html, 'seed_lost_before_scoring_saved_name_unknown', 'lost-seed reason shown');
has(html, 'never matches on Windows paths', 'windows defect verbatim');
has(html, 'no tasks generated or scored', 'windows defect consequence');
has(text, 'Disclosure lost_seed_commitment_superseded', 'text disclosure lost seed');
has(text, 'Disclosure windows_entry_guard_defect', 'text disclosure windows');

// Rule 5: fail-closed promotion gates (tamper negatives)
function tampered(mut, label, problem) {
  const r = clone(record); mut(r);
  const mm = pc.model(r);
  ok(!mm.valid && !mm.claim_allowed && mm.outcome === null &&
     mm.problems.includes(problem), label + ' -> ' + problem);
  has(pc.renderHtml(r), 'No capability claim', label + ' html refuses claim');
}
tampered(r => { r.events[2].payload.custody.reveal_verified = false; },
  'reveal false', 'promotion_reveal_not_verified');
tampered(r => { r.events[1].payload.custody.seed_commitment = '0'.repeat(64); },
  'commitment mismatch', 'promotion_commitment_mismatch');
tampered(r => { r.events[1].payload.custody.seed_seen_by_mira = true;
                r.events[2].payload.custody.seed_seen_by_mira = true; },
  'seed seen', 'promotion_seed_seen_by_mira');
tampered(r => { delete r.events[3].payload.ceiling; },
  'ceiling missing', 'promotion_ceiling_missing');
tampered(r => { r.chain.ok = false; }, 'chain not ok', 'chain_not_ok');
tampered(r => { for (const e of r.events) delete e.payload.custody; },
  'custody stripped', 'promotion_custody_missing');

// Rule 5b: pilot regression — cap1 model/hash unchanged by extension
const cap1 = pc.model(load('arena-cap1-record.json'));
ok(cap1.card_hash === 'ad67e14d71e102767982656cc51ba9e4e47654b61ec2650156a85efa807c6fe4',
   'cap1 pilot card_hash unchanged');
ok(!('custody' in cap1) && cap1.disclosures.length === 0, 'cap1 no custody/disclosures added');
has(cap1.tier_label, 'PILOT TIER — not promotion-tier', 'cap1 pilot label intact');

// Rule 6: escaping + determinism
const xss = clone(record);
xss.events[3].payload.ceiling = '<script>alert(1)</script>';
const xh = pc.renderHtml(xss);
ok(!xh.includes('<script>alert') && xh.includes('&lt;script&gt;'), 'XSS escaped');
ok(pc.renderHtml(record) === html && pc.renderText(record) === text &&
   pc.model(record).card_hash === m.card_hash, 'deterministic render + hash');
ok(m.live_write === false && pc.live_write === false, 'live_write false');

console.log(`promo1-proof-card tests: ${n - fail}/${n} passed`);
if (fail) process.exit(1);
