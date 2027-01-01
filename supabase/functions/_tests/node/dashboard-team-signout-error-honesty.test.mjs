// Dashboard team/signout error honesty (2026-12-31 q30 1106): the five
// team catch branches route through confirmedErrText and the sign-out
// title only takes a non-empty string message; malformed shapes show
// "unknown error" / "Sign out failed", never coerced "undefined"/
// "[object Object]"/"42". Valid message byte-identical.
// Run: node supabase/functions/_tests/node/dashboard-team-signout-error-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("5 team sites routed; signout guard present; raw forms gone", () => {
  assert.equal(dash.split("teamMsg(confirmedErrText(e), 'err')").length - 1, 5);
  assert.ok(!dash.includes("teamMsg(e.message"), "raw team message gone");
  // 2027-01-01 q30 1306 superseded: raw message no longer in title at
  // all; redirect gated on auth-js success shape (error === null).
  assert.ok(!dash.includes("r.error.message"), "raw signout message gone");
  assert.ok(dash.includes("signOutResultState(r)!=='signed-out'"));
  assert.ok(!dash.includes("(r.error && r.error.message) ||"), "raw title gone");
});

t("helper re-executed: valid exact, malformed -> unknown error", () => {
  const m = dash.match(/function confirmedErrText\(error\)\{[\s\S]*?\n      \}/);
  assert.ok(m, "helper present");
  const confirmedErrText = eval(`(${m[0]})`);
  assert.equal(confirmedErrText(new Error("already on a team")), "already on a team");
  assert.equal(confirmedErrText({ message: "invite expired" }), "invite expired");
  const bad = [null, undefined, "boom", 42, {}, { message: undefined },
               { message: {} }, { message: 42 }, { message: true },
               { message: [] }, { message: "" }];
  for (const e of bad) {
    assert.equal(confirmedErrText(e), "unknown error", JSON.stringify(e));
  }
});

console.log(`dashboard-team-signout-error-honesty: ${n}/${n} PASS`);
