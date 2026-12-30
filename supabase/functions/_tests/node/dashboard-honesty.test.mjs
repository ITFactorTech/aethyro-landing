// Dashboard honesty (2026-12-29): unchecked .json() / raw fetch
// errors / false-zero balance / stuck write buttons replaced with
// confirmed-vs-unknown wording; setup redirect https-only.
// Run: node supabase/functions/_tests/node/dashboard-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const db = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("both fetches parse-fail to null, no unchecked .json()", () => {
  assert.equal((db.match(/r\.json\(\)\.catch\(function\(\)\{ return null; \}\)/g) || []).length, 2);
  assert.ok(!db.includes("var d = await r.json();"));
});
t("setup-auto-topup: confirmed error verbatim, https-only redirect", () => {
  assert.match(db, /if\(!r\.ok && d && typeof d\.error === 'string'\)\{ autoTopupMsg\(d\.error/);
  assert.match(db, /d\.url\.indexOf\('https:\/\/'\) !== 0/);
  assert.match(db, /Couldn't confirm setup started — nothing was charged/);
  assert.ok(!db.includes("Network error starting setup"));
});
t("team-manage: unknown wording, never raw fetch/parse error", () => {
  assert.match(db, /if\(!r\.ok && d && typeof d\.error === 'string'\) throw new Error\(d\.error\);/);
  assert.equal((db.match(/Couldn't confirm the result — reload to check before retrying\./g) || []).length, 2);
  assert.ok(!db.includes("throw new Error(d.error || 'Request failed')"));
});
t("refreshCredits never renders false 0, never throws to caller", () => {
  assert.match(db, /if\(b\.error \|\| b\.data == null \|\| !isFinite\(Number\(b\.data\)\)\) return;/);
  assert.ok(!db.includes("? Number(b.data) : 0"));
});
t("write handlers restore button with unknown-state message", () => {
  for (const frag of [
    "Couldn't confirm whether auto-topup turned off",
    "Couldn't confirm whether the cap saved",
    "Couldn't confirm whether the cap was removed",
    "Couldn't confirm whether the key was revoked",
    "Couldn't confirm whether a key was created",
  ]) assert.ok(db.includes(frag), frag);
  assert.match(db, /ce\.confirmed = true/);
});
console.log(`dashboard-honesty: ${n}/${n} PASS`);
