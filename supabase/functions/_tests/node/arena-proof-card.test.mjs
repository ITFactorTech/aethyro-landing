import { createRequire } from 'node:module';
import assert from 'node:assert';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const pc = require('../../../../app/arena-proof-card.js');
const load = (n) => JSON.parse(fs.readFileSync(new URL(`../../../../app/arena-cap${n}-record.json`, import.meta.url), 'utf8'));
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };

const cap1 = load(1), cap5 = load(5), cap7 = load(7), cap11 = load(11);
const m1 = pc.model(cap1), h1 = pc.renderHtml(cap1), t1 = pc.renderText(cap1);
ok(m1.valid && m1.claim_allowed, 'cap1 valid claim');
ok(m1.tier === 'pilot' && m1.tier_label.includes('PILOT TIER'), 'pilot label from record');
ok(m1.tier_label.includes('not promotion-tier') && m1.tier_label.includes('not a public claim'), 'honest tier qualifiers');
ok(m1.outcome === 'acquisition', 'outcome shown');
ok(h1.includes('0/400') && h1.includes('400/400'), 'baseline and candidate counts rendered');
ok(h1.includes('retention pending'), 'retention pending rendered, not implied passed');
ok(h1.includes('Promotion') && h1.includes('none'), 'promotion none rendered');
ok(h1.includes('integrity, not secrecy, not promotion'), 'chain note qualified');
ok(!/\bVERIFIED\b/.test(h1) && !/\bVERIFIED\b/.test(t1), 'VERIFIED never unqualified');
ok(h1.includes('not general intelligence'), 'ceiling verbatim rendered');
ok(pc.renderHtml(cap1) === h1 && pc.model(cap1).card_hash === m1.card_hash, 'deterministic render + hash');
ok(/^[0-9a-f]{64}$/.test(m1.card_hash), 'card hash sha256');
ok(pc.model(cap11).capability_id === 'arena.cap11.logarithms', 'cap11 renders');
ok(pc.renderHtml(cap5).includes('iteration1_fail'), 'cap5 FAIL disclosure rendered, not hidden');
ok(pc.renderHtml(cap7).includes('generator_defect'), 'cap7 defect disclosure rendered');
ok(pc.renderHtml(cap7).includes('398/400'), 'cap7 exact count, not rounded up');

// Fail-closed: broken chain refuses the claim.
const broken = JSON.parse(JSON.stringify(cap1)); broken.chain.ok = false;
const mb = pc.model(broken);
ok(!mb.valid && !mb.claim_allowed && mb.outcome === null, 'broken chain refuses claim');
ok(pc.renderHtml(broken).includes('No capability claim'), 'broken chain card wording');
// Missing tier refuses.
const noTier = JSON.parse(JSON.stringify(cap1));
delete noTier.events[0].payload.tier; delete noTier.events[3].payload.tier;
ok(!pc.model(noTier).claim_allowed, 'missing tier refuses claim');
// Unknown tier never upgrades.
const weird = JSON.parse(JSON.stringify(cap1));
weird.events[0].payload.tier = 'gold'; weird.events[3].payload.tier = 'gold';
const mw = pc.model(weird);
ok(!mw.claim_allowed && mw.tier_label.includes('UNVERIFIED TIER'), 'unknown tier no claim');
// Empty/garbage record.
ok(!pc.model(null).claim_allowed && !pc.model({}).claim_allowed, 'garbage record fail-closed');
// XSS: record-derived strings escaped.
const xss = JSON.parse(JSON.stringify(cap1));
xss.record = '<script>alert(1)</script>';
xss.events[3].payload.ceiling = '<img src=x onerror=alert(1)>';
const hx = pc.renderHtml(xss);
ok(!hx.includes('<script>alert') && !hx.includes('<img src=x'), 'XSS escaped');
ok(hx.includes('&lt;script&gt;'), 'escaped form present');
ok(pc.live_write === false, 'live_write false');
console.log(`arena-proof-card ${pass}/${pass} PASS`);
