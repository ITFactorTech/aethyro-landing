import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const r=p=>fs.readFileSync(new URL('../../../../'+p,import.meta.url),'utf8');
test('pricing pack selection is not begin_checkout',()=>{const s=r('pricing.html');assert(!s.includes('begin_checkout'));assert(s.includes('pack_selected'));});
test('buy signup preserves intent honestly',()=>{const s=r('app/signup.html');assert(s.includes('buy_signup_viewed'));assert(s.includes('No charge until you confirm on Stripe'));assert(!s.includes('begin_checkout'));});
test('cancel recovery reopens selected pack',()=>{const s=r('app/chat.html');assert(s.includes("openCreditModal('checkout_cancelled',wanted)"));assert(s.includes('checkout_redirect'));});
test('stripe return urls carry pack',()=>{assert(r('supabase/functions/buy-credits/index.ts').includes('purchase=cancelled&pack=${pack}'));});
