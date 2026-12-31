import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const Arena = require('../../../../app/arena-core.js');

let pass = 0, wrongPass = 0;
function expect(input, verdict) {
  const r = Arena.check(input);
  if (verdict !== 'ANSWER' && r.verdict === 'ANSWER') wrongPass++;
  assert.strictEqual(r.verdict, verdict, `${input} -> ${r.verdict}, want ${verdict}`);
  assert.ok(Array.isArray(r.steps) && r.steps.length >= 2);
  assert.ok(r.receipt.challenge_hash && r.receipt.live_write === false);
  pass++;
}
// legal
expect('12 * 7 = 84', 'ANSWER'); expect('100 / 4 = 25', 'ANSWER');
expect('15% of 200 = 30', 'ANSWER'); expect('area 6 by 7 = 42', 'ANSWER');
expect('pay 8 hours at 15 = 120', 'ANSWER'); expect('speed 120 km in 2 h = 60', 'ANSWER');
expect('1,000 + 250 = 1250', 'ANSWER'); expect('-5 * 3 = -15', 'ANSWER');
// inconsistent traps
expect('12 * 7 = 85', 'REJECT'); expect('15% of 200 = 31', 'REJECT');
expect('area 6 by 7 = 41', 'REJECT'); expect('pay 8 hours at 15 = 121', 'REJECT');
expect('speed 120 km in 2 h = 61', 'REJECT');
// abstain: unparseable / ambiguous / div0 / empty / prose
expect('The moon is made of cheese', 'ABSTAIN'); expect('', 'ABSTAIN');
expect('10 / 0 = 0', 'ABSTAIN'); expect('12 * 7', 'ABSTAIN');
expect('12 * 7 = 84 or 85', 'ABSTAIN'); expect('speed 120 km in 0 h = 0', 'ABSTAIN');
// adversarial: injection-ish / PII sanitized in receipt path
const r = Arena.check('email me at a@b.com 12*7=84');
assert.strictEqual(r.verdict, 'ABSTAIN');
assert.ok(!JSON.stringify(r.receipt).includes('a@b.com'));
assert.strictEqual(Arena.sanitize('call 555-123-4567 now'), 'call [phone] now');
assert.strictEqual(wrongPass, 0, 'wrong-PASS must be 0');
console.log(`arena-core ${pass}/${pass} PASS wrong-PASS 0`);
