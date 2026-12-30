// Signup/login honesty (2026-12-29): a thrown signUp/signIn is an
// unknown outcome, not a refusal — no raw errors, human-check token
// reset for retry, and created/signed-in claims only on a confirmed
// user/session.
// Run: node supabase/functions/_tests/node/signup-login-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const su = readFileSync(new URL("app/signup.html", root), "utf8");
const li = readFileSync(new URL("app/login.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("signup thrown: unknown wording, token reset, button restored, no raw error", () => {
  assert.match(su, /\}catch\(err\)\{[\s\S]*?humanReset\(\);[\s\S]*?could not confirm whether your account was created[\s\S]*?btn\.disabled=false; btn\.textContent='Create account →';/);
  assert.ok(!su.includes("show(authMsg(err),'err')"));
});
t("signup created claim only on confirmed user", () => {
  assert.match(su, /if\(r\.data && r\.data\.user\)\{ show\('Account created/);
  assert.equal((su.match(/Account created/g) || []).length, 1);
  // no-user/no-session path restores the button instead of "Check your email"
  assert.match(su, /nothing confirms creation\.[\s\S]*?btn\.disabled=false;/);
});
t("login signed-in only on confirmed session, before event/redirect", () => {
  const guard = li.indexOf("if(!r.data || !r.data.session)");
  assert.ok(guard !== -1);
  assert.ok(guard < li.indexOf("gtag('event','login',{method:'email'"));
  assert.ok(guard < li.lastIndexOf("location.href=nextUrl;"));
  assert.match(li, /could not confirm that you are signed in/);
});
t("login thrown: unknown wording, no raw error, button restored", () => {
  assert.match(li, /\}catch\(err\)\{[\s\S]*?could not confirm whether you are signed in[\s\S]*?btn\.disabled=false; btn\.textContent='Log in →';/);
  assert.ok(!li.includes("show((err&&err.message)||String(err),'err')"));
});
console.log(`signup-login-honesty: ${n}/${n} PASS`);
