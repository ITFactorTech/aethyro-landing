import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const cap1 = require('../../../../app/arena-cap1.js');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };

// T0 consistent: 80 -> -25% = 60 -> +10% = 66
ok(cap1.check('start 80.00, 25% off, then 10% increase = 66.00').verdict === 'ANSWER', 'T0 consistent');
// Additive trap: 80 * (1-0.15) = 68 claimed, truth 66 -> REJECT
ok(cap1.check('start 80.00, 25% off, then 10% increase = 68.00').verdict === 'REJECT', 'additive trap');
// T1 discount+tax: 200 -> -10% = 180 -> +5% = 189
ok(cap1.check('price 200.00 discounted 10% then taxed 5% = 189.00').verdict === 'ANSWER', 'T1 discount tax');
// T1 markup+discount: 100 -> +20% = 120 -> -20% = 96 (not back to 100)
ok(cap1.check('100.00 marked up 20% then discounted 20% = 96.00').verdict === 'ANSWER', 'T1 markup discount');
ok(cap1.check('100.00 marked up 20% then discounted 20% = 100.00').verdict === 'REJECT', 'round-trip trap');
// Out of scope delegates/abstains, never guesses
ok(cap1.check('start 80.00, 25% off = 60.00').verdict === 'ABSTAIN', 'one-step out of scope abstains');
ok(cap1.check('start 5.00, 25% off, then 10% increase = 4.13').verdict === 'ABSTAIN', 'below scope range abstains');
ok(cap1.check('start 80.00, 90% off, then 10% increase = 8.80').verdict === 'ABSTAIN', 'percent above scope abstains');
ok(cap1.check('what is the weather').verdict === 'ABSTAIN', 'unrelated abstains');
// Delegation regression: core shapes still verified
ok(cap1.check('12 * 7 = 84').verdict === 'ANSWER', 'core arithmetic delegated');
ok(cap1.check('12 * 7 = 85').verdict === 'REJECT', 'core trap delegated');
ok(cap1.check('15% of 200 = 30').verdict === 'ANSWER', 'core percent delegated');
ok(cap1.live_write === false, 'live_write false');
console.log(`arena-cap1 ${pass}/${pass} PASS`);
