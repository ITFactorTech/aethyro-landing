// Resend fetch timeouts (2026-12-29): no Resend send may hang unbounded
// with a pre-send claim already taken; timeout = thrown fetch = unknown
// outcome, so existing claim release/keep paths decide as before.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/resend-timeout.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  RESEND_BATCH_TIMEOUT_MS, RESEND_TIMEOUT_MS, resendTimeoutSignal,
} from "../../_shared/resend.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("constants in line with existing 8-15s outbound bounds", () => {
  assert.equal(RESEND_TIMEOUT_MS, 10_000);
  assert.equal(RESEND_BATCH_TIMEOUT_MS, 20_000);
  assert.ok(RESEND_BATCH_TIMEOUT_MS > RESEND_TIMEOUT_MS);
});
await t("signal actually aborts", async () => {
  const sig = resendTimeoutSignal(5);
  assert.equal(sig.aborted, false);
  await new Promise((r) => { const k=setInterval(()=>{},50); sig.addEventListener("abort",()=>{clearInterval(k);r();},{once:true}); }); // keep loop alive: timeout signal timer is unref-ed
  assert.equal(sig.aborted, true);
  assert.equal(sig.reason?.name, "TimeoutError");
});
const SENDERS = [
  "send-low-credit-email", "send-newsletter", "send-onboarding-email",
  "send-routine-result-email", "send-testimonial-request", "send-welcome-email",
];
await t("all 6 Resend call sites wired with a timeout signal", () => {
  for (const s of SENDERS) {
    const src = read(`supabase/functions/${s}/index.ts`);
    assert.match(src, /from "\.\.\/_shared\/resend\.ts"/, s);
    assert.match(src, /signal: resendTimeoutSignal\(/, s);
  }
  assert.match(read("supabase/functions/send-newsletter/index.ts"),
    /resendTimeoutSignal\(RESEND_BATCH_TIMEOUT_MS\)/);
});
await t("no Resend fetch anywhere lacks a signal in its options", () => {
  const fnDir = new URL("supabase/functions/", root);
  for (const d of readdirSync(fnDir, { withFileTypes: true })) {
    if (!d.isDirectory() || d.name.startsWith("_")) continue;
    let src; try { src = read(`supabase/functions/${d.name}/index.ts`); } catch { continue; }
    for (const m of src.matchAll(/fetch\("https:\/\/api\.resend\.com[^)]*?\{([\s\S]*?)\}\);/g))
      assert.match(m[1], /signal:/, `${d.name}: Resend fetch without signal`);
  }
});
await t("welcome retry stays 429-only (timeout not retried = no dup send)", () => {
  const src = read("supabase/functions/send-welcome-email/index.ts");
  assert.match(src, /res\.status === 429 && attempt < MAX_RESEND_RETRIES/);
  assert.doesNotMatch(src, /catch[\s\S]{0,200}continue/);
});
console.log(`${n}/${n} PASS`);
