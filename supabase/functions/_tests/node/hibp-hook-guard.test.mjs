// HIBP hook guard (2026-12-29): body/password bounds, JWT alg+time
// claims, strict hex signature, global 600/hr outbound cap fail-open.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/hibp-hook-guard.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  HIBP_HOOK_HOURLY_CAP,
  MAX_HOOK_BODY_CHARS,
  MAX_PASSWORD_LEN,
  hibpOverCap,
  hibpWindowStart,
  hookJwtClaimsValid,
  isCheckablePassword,
  isHexSignature,
} from "../../_shared/hibp.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const NOW = 1_800_000_000;

await t("caps: body 16KiB, password 1024, global 600/hr", () => {
  assert.equal(MAX_HOOK_BODY_CHARS, 16384);
  assert.equal(MAX_PASSWORD_LEN, 1024);
  assert.equal(HIBP_HOOK_HOURLY_CAP, 600);
});
await t("isCheckablePassword: string 1..1024 only", () => {
  assert.equal(isCheckablePassword("hunter2"), true);
  assert.equal(isCheckablePassword("x".repeat(1024)), true);
  for (const v of ["", "x".repeat(1025), null, undefined, 42, {}, [], true])
    assert.equal(isCheckablePassword(v), false, String(v).slice(0, 20));
});
await t("isHexSignature: even-length hex only", () => {
  assert.equal(isHexSignature("ab12CD"), true);
  for (const v of ["", "a", "abc", "zz", "ab 12", "0x12"])
    assert.equal(isHexSignature(v), false, v);
});
await t("JWT claims: HS256 + in-window exp/nbf/iat pass; missing claims pass", () => {
  assert.equal(hookJwtClaimsValid(b64u({ alg: "HS256" }), b64u({ exp: NOW + 60, nbf: NOW - 60, iat: NOW - 60 }), NOW), true);
  assert.equal(hookJwtClaimsValid(b64u({ alg: "HS256" }), b64u({}), NOW), true);
  assert.equal(hookJwtClaimsValid(b64u({ alg: "HS256" }), b64u({ exp: "soon" }), NOW), true);
});
await t("JWT claims: wrong alg, expired, future nbf/iat, junk fail", () => {
  assert.equal(hookJwtClaimsValid(b64u({ alg: "none" }), b64u({}), NOW), false);
  assert.equal(hookJwtClaimsValid(b64u({ alg: "HS384" }), b64u({}), NOW), false);
  assert.equal(hookJwtClaimsValid(b64u({ alg: "HS256" }), b64u({ exp: NOW }), NOW), false);
  assert.equal(hookJwtClaimsValid(b64u({ alg: "HS256" }), b64u({ nbf: NOW + 3600 }), NOW), false);
  assert.equal(hookJwtClaimsValid(b64u({ alg: "HS256" }), b64u({ iat: NOW + 3600 }), NOW), false);
  assert.equal(hookJwtClaimsValid("!!!", b64u({}), NOW), false);
  assert.equal(hookJwtClaimsValid(b64u({ alg: "HS256" }), "!!!", NOW), false);
});
await t("cap/window: over only above 600, junk not over; UTC hour floor", () => {
  assert.equal(hibpOverCap(600), false);
  assert.equal(hibpOverCap(601), true);
  for (const c of [null, undefined, NaN, Infinity, "601", {}])
    assert.equal(hibpOverCap(c), false);
  assert.equal(hibpWindowStart(Date.UTC(2026, 11, 29, 3, 36, 48)), "2026-12-29T03:00:00.000Z");
});
await t("wiring: body cap < parse, password guard < budget < HIBP, fail-open kept", () => {
  const src = read("supabase/functions/check-leaked-password/index.ts");
  const at = (s) => { const i = src.indexOf(s); assert.ok(i >= 0, s); return i; };
  assert.ok(at("rawBody.length > MAX_HOOK_BODY_CHARS") < at("JSON.parse(rawBody)"));
  assert.ok(at("isCheckablePassword(payload.password)") < at("await hibpBudgetExhausted()"));
  assert.ok(at("await hibpBudgetExhausted()") < at("await checkHibp(payload.password)"));
  assert.ok(src.includes('p_key_type: "hibp_hook"') && src.includes('p_key_value: "global"'));
  // Fail-open signup semantics unchanged: budget/RPC/missing-env allow,
  // missing-signature path untouched.
  assert.ok(src.includes("rate limit check failed, allowing check"));
  assert.ok(src.includes("no signature header found"));
  assert.ok(src.includes("hookJwtClaimsValid(headerB64, payloadB64"));
  assert.ok(src.includes("isHexSignature(hex)"));
});
console.log(`${n}/${n} PASS`);
