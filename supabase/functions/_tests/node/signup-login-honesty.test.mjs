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
  // Restack union: both gates must precede the created claim —
  // signupResultState (old stack, stricter) and confirmedUser
  // (fresh stack). Neither assertion weakened.
  const gate = su.indexOf("state!=='session' && state!=='confirm'");
  assert.ok(gate !== -1 && gate < su.indexOf("Account created"));
  assert.match(su, /if\(confirmedUser\(r\)\)\{ show\('Account created/);
  assert.equal((su.match(/Account created/g) || []).length, 1);
  // unconfirmed path restores the button instead of "Check your email"
  assert.match(su, /could not confirm whether your account was created[\s\S]*?btn\.disabled=false;/);
});
t("login signed-in only on confirmed session, before event/redirect", () => {
  // 2027-01-01 q30 0436: truthy-session guard superseded by the
  // stricter signInResultState shape check (access_token + user.id).
  const guard = li.indexOf("if(state!=='signed-in')");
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
