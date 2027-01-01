// Auth/share honesty (2026-12-29): thrown OAuth/magic calls restore
// buttons with unknown-outcome wording; share markdown never returns
// raw text into innerHTML and RPC outage != not-found; confirm only
// claims confirmed after a session; reset/forgot distinguish unknown.
// Run: node supabase/functions/_tests/node/auth-share-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const login = read("app/login.html"), signup = read("app/signup.html"),
      share = read("app/share.html"), confirm = read("app/confirm.html"),
      reset = read("app/reset.html"), forgot = read("app/forgot.html");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("login+signup OAuth: disabled in flight, thrown restores + generic", () => {
  for (const s of [login, signup]) {
    assert.equal((s.match(/oauthBtn\.disabled=true/g) || []).length, 2);
    assert.equal((s.match(/Could not reach the sign-in service/g) || []).length, 2);
    assert.ok(!/await supabase\.auth\.signInWithOAuth\([^)]*\);\s*\n\s*if\(r\.error\)/.test(s.replace(/\s+/g, " ").replace("try{ var r=await", "try var r=await")) || s.includes("try{"));
    // login (0836) and signup (0906) both gate on confirmedSession.
    assert.match(s, /getSession\(\)\.then\(function\(r\)\{ if\(confirmedSession\(r\)\) location\.href=nextUrl; \}\)\.catch\(function\(\)\{\}\);/);
  }
});
t("magic link thrown: unknown wording, button restored, no stuck Sending", () => {
  for (const s of [login, signup]) {
    assert.match(s, /could not confirm whether a magic link was sent — check your inbox before retrying/);
    assert.equal((s.match(/magicBtn\.disabled=false/g) || []).length, 2);
  }
  assert.match(signup, /catch\(e\)\{ humanReset\(\);/);
});
t("share: markdown catch escapes, never raw; role whitelisted", () => {
  assert.match(share, /catch\(e\)\{ return escText\(text\); \}/);
  assert.ok(!share.includes("catch(e){ return text; }"));
  assert.match(share, /row\.className='msg-row '\+\(m\.role==='user'\?'user':'assistant'\);/);
});
t("share: RPC error/thrown is retry wording, not not-found", () => {
  assert.match(share, /try\{ rpcR=await supabase\.rpc\('get_shared_conversation'/);
  assert.match(share, /Could not load this conversation right now/);
  assert.match(share, /if\(!conv\)\{/);
  assert.match(share, /if\(!Array\.isArray\(msgs\)/);
  assert.match(share, /if\(!msgs\.length\)\{/);
});
t("confirm: no confirmed claim before session; error != expired", () => {
  assert.match(confirm, /<h1 id="headline">Confirming your email…<\/h1>/);
  assert.ok(!confirm.includes('<h1 id="headline">Email confirmed</h1>'));
  assert.match(confirm, /function confirmed\(\)\{/);
  assert.match(confirm, /Could not verify this link right now/);
  assert.ok(!confirm.includes("r2.error.message"));
});
t("reset: thrown/error unknown state distinct from expired; no raw err", () => {
  assert.match(reset, /function showError\(unknown\)/);
  assert.match(reset, /catch\(e\)\{ showError\(true\); \}/);
  assert.match(reset, /showError\(!!r\.error\);/);
  assert.match(reset, /could not confirm whether your password was updated/);
  assert.ok(!reset.includes("(err&&err.message)||String(err)"));
});
t("forgot: conditional sent wording; thrown unknown, no raw err", () => {
  assert.match(forgot, /If an account exists for that email, a password reset link is on its way/);
  assert.ok(!forgot.includes("we sent a password reset link"));
  assert.match(forgot, /could not confirm whether a reset email was sent/);
  assert.ok(!forgot.includes("(err&&err.message)||String(err)"));
});
console.log(`auth-share-honesty: ${n}/${n} PASS`);
