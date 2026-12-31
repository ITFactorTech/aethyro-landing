// Admin moderateReview error/response-shape honesty (2026-12-31 q30
// 0836): malformed RPC resolutions are unknown (not silent success);
// non-string error messages alert 'unknown error', never coerced
// fake text. Valid success/error behavior identical.
// Run: node supabase/functions/_tests/node/admin-moderatereview-error-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("response-shape + errMsg guards present; old unguarded forms gone", () => {
  assert.ok(admin.includes("res.error !== null && !res.error"));
  assert.ok(admin.includes("!('error' in res)"));
  assert.ok(admin.includes(
    "const errMsg = e => (e && typeof e.message === 'string' && e.message) ? e.message : 'unknown error';"));
  for (const old of ["({ error } = await sb.rpc('moderate_testimonial'",
                     "alert('Could not update: ' + error.message);",
                     "((error && error.message) || 'unknown error')"]) {
    assert.ok(!admin.includes(old), `old unguarded form gone: ${old}`);
  }
});

const grab = name => {
  const m = admin.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`));
  assert.ok(m, `${name} present`);
  return m[0];
};
let rpcImpl, alerts, reloads, row;
const document = { getElementById: () => row };
const sb = { rpc: (...a) => rpcImpl(...a) };
const alert = msg => alerts.push(msg);
const loadReviews = () => { reloads++; };
const moderateReview = eval(`(() => { ${grab("moderateReview")} return moderateReview; })()`);

const run = async impl => {
  rpcImpl = impl; alerts = []; reloads = 0;
  row = { dataset: {}, style: {} };
  await moderateReview("r1", true);
  return { alerts, reloads, row };
};

await (async () => {
  let r = await run(async () => ({ data: null, error: null }));
  assert.deepEqual(r.alerts, [], "valid success: no alert");
  assert.equal(r.reloads, 1, "valid success reloads");

  r = await run(async () => ({ data: null, error: { message: "Forbidden" } }));
  assert.deepEqual(r.alerts, ["Could not update: Forbidden"], "valid error exact");
  assert.equal(r.reloads, 0, "valid error: no reload");
  assert.equal(r.row.dataset.busy, undefined, "valid error unbusies row");
  assert.equal(r.row.style.opacity, "1", "valid error restores opacity");

  for (const bad of [{}, "ok", 42, null, { error: undefined }, { error: false }, { error: 0 }]) {
    r = await run(async () => bad);
    assert.equal(r.alerts.length, 1, `malformed ${JSON.stringify(bad)} alerts`);
    assert.ok(r.alerts[0].includes("may or may not have applied"),
      `malformed ${JSON.stringify(bad)} is unknown, not success`);
    assert.ok(r.alerts[0].endsWith("unknown error"), "malformed: unknown error text");
    assert.equal(r.reloads, 1, "malformed reloads to re-read truth");
  }

  for (const err of ["boom", { message: {} }, { message: 42 }, { message: "" }, {}]) {
    r = await run(async () => ({ data: null, error: err }));
    assert.deepEqual(r.alerts, ["Could not update: unknown error"],
      `non-string-message error ${JSON.stringify(err)}`);
    assert.equal(r.reloads, 0, "known failure: no reload");
    assert.equal(r.row.dataset.busy, undefined, "known failure unbusies");
  }

  r = await run(async () => { throw {}; });
  assert.ok(r.alerts[0].includes("may or may not have applied") &&
            r.alerts[0].endsWith("unknown error"), "thrown {}: unknown, no coercion");
  assert.equal(r.reloads, 1, "thrown reloads");
  r = await run(async () => { throw new Error("net down"); });
  assert.ok(r.alerts[0].endsWith("net down"), "thrown Error message preserved");

  for (const a of alerts) assert.ok(!a.includes("[object Object]") && !a.includes("undefined"));
  n++; console.log(`ok ${n} - moderateReview re-executed: valid identical, malformed unknown, no coerced text`);
})();

console.log(`admin-moderatereview-error-shape-honesty: ${n}/${n} PASS`);
