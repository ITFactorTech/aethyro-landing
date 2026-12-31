// Admin restricted-email honesty (2026-12-31 q30 1006):
// init's restricted branch only interpolates a non-empty string email;
// malformed session shapes show "an unknown account", never coerced
// "undefined"/"[object Object]"/"42"/"true". Valid email identical.
// Run: node supabase/functions/_tests/node/admin-restricted-email-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("emailLabel guard present; raw ${email} interpolation gone", () => {
  assert.ok(admin.includes(
    "const emailLabel = (typeof email === 'string' && email) ? email : 'an unknown account';"));
  assert.ok(admin.includes(
    "`This page is restricted. You're signed in as ${emailLabel}.`"));
  assert.ok(!admin.includes("signed in as ${email}"), "raw interpolation gone");
});

const grab = name => {
  const m = admin.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`));
  assert.ok(m, `${name} present`);
  return m[0];
};
const helper = admin.match(/const loadErrMsg = [\s\S]*?fallback;/)[0];
let sessionImpl, els, statsCalls;
const mkEl = () => ({ innerHTML: "", textContent: "", hidden: false, style: {} });
const document = { getElementById: id => (els[id] ??= mkEl()) };
const sb = { auth: { getSession: () => sessionImpl() } };
const window = { location: {} };
const fns = eval(`(() => {
  ${helper}
  const ADMIN_EMAIL = 'admin@example.com';
  const loadStats = async () => { statsCalls++; };
  ${grab("init")}
  return { init };
})()`);
const run = async session => {
  els = {}; statsCalls = 0; window.location = {};
  sessionImpl = async () => ({ data: { session }, error: null });
  await fns.init();
};

await (async () => {
  // Valid non-admin email: byte-identical sentence.
  await run({ user: { email: "someone@example.com" } });
  assert.equal(els["error-msg"].textContent,
    "This page is restricted. You're signed in as someone@example.com.",
    "valid non-admin exact");
  assert.equal(els["error-screen"].hidden, false, "error screen shown");
  assert.equal(statsCalls, 0, "no stats load for restricted");
  assert.equal(window.location.href, undefined, "no redirect when session exists");

  // Admin email passes through to sidebar + loadStats, no error text.
  await run({ user: { email: "admin@example.com" } });
  assert.equal(els["sidebar-email"].textContent, "admin@example.com", "sidebar exact");
  assert.equal(statsCalls, 1, "stats loaded for admin");
  assert.equal(els["error-msg"], undefined, "no error shown for admin");

  // Malformed identity shapes -> honest unknown account, no coercion.
  const bad = [{}, { user: null }, { user: {} },
               { user: { email: undefined } }, { user: { email: {} } },
               { user: { email: 42 } }, { user: { email: true } },
               { user: { email: [] } }, { user: { email: "" } }];
  for (const session of bad) {
    await run(session);
    assert.equal(els["error-msg"].textContent,
      "This page is restricted. You're signed in as an unknown account.",
      `${JSON.stringify(session)} -> unknown account`);
    assert.equal(els["error-screen"].hidden, false, "error screen shown");
    assert.equal(statsCalls, 0, "no stats load for malformed identity");
  }
  n++; console.log(`ok ${n} - init re-executed: valid identical, admin passes, malformed -> unknown account`);
})();

console.log(`admin-restricted-email-honesty: ${n}/${n} PASS`);
