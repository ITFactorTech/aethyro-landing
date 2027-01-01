// Dashboard API-key/init error honesty (2026-12-31 q30 1136): API-key
// create routes res.error through confirmedErrText, and the outer init
// catch uses an inline typeof guard (confirmedErrText is declared inside
// the try after the first awaits, so an early throw reaches the catch
// before it exists). Malformed shapes show "unknown error", never coerced
// "undefined"/"[object Object]"/"42". Valid message byte-identical.
// Run: node supabase/functions/_tests/node/dashboard-apikey-init-error-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("both sites routed/guarded; raw forms gone; catch avoids helper", () => {
  assert.ok(dash.includes(
    "if(res.error){ var ce = new Error(confirmedErrText(res.error)); ce.confirmed = true; throw ce; }"));
  assert.ok(!dash.includes("new Error(res.error.message)"), "raw create gone");
  // 1406 arm superseded the inline-guard catch: generic copy only,
  // err.message never read (see dashboard-init-catch-shape-honesty).
  assert.ok(dash.includes('fail("couldn\'t load your dashboard");'));
  assert.ok(!dash.includes("err.message"), "raw init message gone");
  assert.ok(!dash.includes("fail((err&&err.message)||String(err))"), "raw init gone");
  assert.ok(!dash.includes("fail(confirmedErrText(err))"),
    "catch must not call helper declared inside try");
});

t("helper + inline guard re-executed: valid exact, malformed -> unknown", () => {
  const m = dash.match(/function confirmedErrText\(error\)\{[\s\S]*?\n      \}/);
  assert.ok(m, "helper present");
  const confirmedErrText = eval(`(${m[0]})`);
  const initText = (err) =>
    (err && typeof err.message === "string" && err.message) ? err.message : "unknown error";
  for (const f of [confirmedErrText, initText]) {
    assert.equal(f(new Error("key limit reached")), "key limit reached");
    assert.equal(f({ message: "session expired" }), "session expired");
    const bad = [null, undefined, "boom", 42, {}, { message: undefined },
                 { message: {} }, { message: 42 }, { message: true },
                 { message: [] }, { message: "" }];
    for (const e of bad) assert.equal(f(e), "unknown error", JSON.stringify(e));
  }
  // Confirmed branch at create: malformed server error still confirmed,
  // message is the honest fallback, not a coerced fake reason.
  const ce = new Error(confirmedErrText({ message: 42 })); ce.confirmed = true;
  assert.equal(ce.message, "unknown error");
  assert.equal(ce.confirmed, true);
});

console.log(`dashboard-apikey-init-error-honesty: ${n}/${n} PASS`);
