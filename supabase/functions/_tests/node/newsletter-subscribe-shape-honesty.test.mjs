// Newsletter subscribe shape honesty (2027-01-01 q30 0306):
// subscribeHonest confirmed "subscribed" on !ins.error alone; a
// null/malformed result threw outside the try (button stuck on
// "Subscribing…"), a malformed no-error shape falsely toasted
// subscribed, and raw DB error.message was shown verbatim.
// newsletter_signups is anon INSERT-only, so no returned row is
// requested; confirmation is PostgREST's 201 contract only.
// Run: node supabase/functions/_tests/node/newsletter-subscribe-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const nl = readFileSync(new URL("app/newsletter.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = nl.indexOf("function subscribeResultState(ins){");
const end = nl.indexOf("\n  async function listIssues()", start);
assert.ok(start > 0 && end > start);
const { subscribeResultState, subscribeMsg } =
  new Function(nl.slice(start, end) + "\nreturn {subscribeResultState, subscribeMsg};")();

t("201 contract confirms subscribed", () => {
  assert.equal(subscribeResultState({ data: null, error: null, status: 201 }), "subscribed");
  assert.equal(subscribeMsg({ state: "subscribed" }).ok, true);
});
t("null/string/array result is unknown, no throw", () => {
  for (const ins of [null, undefined, "ok", 201, [{ error: null }]])
    assert.equal(subscribeResultState(ins), "unknown");
});
t("no-error off-contract shapes never confirm", () => {
  assert.equal(subscribeResultState({ data: null, error: null, status: 500 }), "unknown");
  assert.equal(subscribeResultState({ data: null, error: null, status: "201" }), "unknown");
  assert.equal(subscribeResultState({ data: null, error: null }), "unknown");
  assert.equal(subscribeResultState({ data: [{ email: "a@b.c" }], error: null, status: 201 }), "unknown");
  assert.equal(subscribeResultState({ error: null, status: 201 }), "unknown");
});
t("23505 at 409 is already; contradictory status is unknown", () => {
  assert.equal(subscribeResultState({ data: null, error: { code: "23505" }, status: 409 }), "already");
  assert.equal(subscribeResultState({ data: null, error: { code: "23505" }, status: 201 }), "unknown");
  assert.equal(subscribeMsg({ state: "already" }).ok, true);
});
t("coded HTTP error is confirmed error, generic copy only", () => {
  assert.equal(subscribeResultState({ data: null, error: { code: "42501", message: "secret db detail" }, status: 403 }), "error");
  const msg = subscribeMsg({ state: "error", message: "secret db detail" });
  assert.equal(msg.ok, false);
  assert.ok(!msg.text.includes("secret"));
});
t("malformed error shapes are unknown, not confirmed error", () => {
  for (const ins of [
    { data: null, error: "boom", status: 500 },
    { data: null, error: {}, status: 500 },
    { data: null, error: { code: 42 }, status: 500 },
    { data: null, error: { code: "42501" }, status: 201 },
    { data: null, error: { code: "42501" } },
  ]) assert.equal(subscribeResultState(ins), "unknown");
});
t("malformed subscribeMsg input reads unknown, no throw", () => {
  for (const res of [null, undefined, "subscribed", {}, { state: "bogus" }]) {
    const msg = subscribeMsg(res);
    assert.equal(msg.ok, false);
    assert.match(msg.text, /could not confirm/);
  }
});
t("source: no raw error.message, no returning select, both sites kept", () => {
  assert.ok(!nl.includes("message:ins.error.message"));
  assert.ok(!nl.includes("res.message"));
  assert.match(nl, /insert\(\{email:em\}\);/);
  assert.equal((nl.match(/await subscribeHonest\(em\)/g) || []).length, 2);
  assert.match(nl, /catch\(e\)\{ return \{state:'unknown'\}; \}/);
});
console.log(`newsletter-subscribe-shape-honesty: ${n}/${n} PASS`);
