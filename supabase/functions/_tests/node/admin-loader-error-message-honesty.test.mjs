// Admin loader error-message honesty (2026-12-31 q30 0906): only a
// non-empty string error.message is shown; object/number/empty
// messages get the per-loader fallback, never coerced fake text.
// Valid string-message behavior identical.
// Run: node supabase/functions/_tests/node/admin-loader-error-message-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("loadErrMsg helper + 4 call sites present; old unguarded form gone", () => {
  assert.ok(admin.includes(
    "(error && typeof error.message === 'string' && error.message) ? error.message : fallback"));
  for (const fb of ["Failed to load team missions.", "Failed to load reviews.",
                    "Failed to load stats.", "Failed to load users."]) {
    assert.ok(admin.includes(`const msg = loadErrMsg(error, '${fb}');`), fb);
    assert.ok(!admin.includes(`(error && error.message) || '${fb}'`), `old form gone: ${fb}`);
  }
});

const grab = name => {
  const m = admin.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`));
  assert.ok(m, `${name} present`);
  return m[0];
};
const helper = admin.match(/const loadErrMsg = [\s\S]*?fallback;/)[0];
let rpcImpl, els;
const mkEl = () => ({ innerHTML: "", textContent: "", hidden: false, style: {} });
const document = { getElementById: id => (els[id] ??= mkEl()) };
const sb = { rpc: (...a) => rpcImpl(...a) };
const fns = eval(`(() => {
  ${grab("escapeHtml")}
  ${helper}
  let statsCache = null, userPage = 1, userSearch = '';
  ${grab("loadTeam")}
  ${grab("loadReviews")}
  ${grab("loadStats")}
  ${grab("loadUsers")}
  return { loadTeam, loadReviews, loadStats, loadUsers };
})()`);

const cases = [
  ["loadTeam", "team-division-tbody", "Failed to load team missions."],
  ["loadReviews", "rev-pending-tbody", "Failed to load reviews."],
  ["loadStats", "error-msg", "Failed to load stats."],
  ["loadUsers", "users-full-tbody", "Failed to load users."],
];
const shown = id => els[id].innerHTML || els[id].textContent;

await (async () => {
  for (const [fn, el, fallback] of cases) {
    els = {};
    rpcImpl = async () => ({ data: null, error: { message: "Forbidden <x>" } });
    await fns[fn]();
    assert.ok(shown(el).includes("Forbidden"), `${fn}: valid message exact`);
    assert.ok(!shown(el).includes(fallback), `${fn}: valid message, no fallback`);

    for (const err of [{}, { message: {} }, { message: 42 }, { message: "" },
                       { message: true }, "boom"]) {
      els = {};
      rpcImpl = async () => ({ data: null, error: err });
      await fns[fn]();
      assert.ok(shown(el).includes(fallback),
        `${fn}: ${JSON.stringify(err)} -> fallback, got: ${shown(el)}`);
      assert.ok(!shown(el).includes("[object Object]") && !shown(el).includes("undefined"),
        `${fn}: no coerced text`);
    }
    for (const thrown of [{}, "boom", { message: 42 }]) {
      els = {};
      rpcImpl = async () => { throw thrown; };
      await fns[fn]();
      assert.ok(shown(el).includes(fallback), `${fn}: thrown ${JSON.stringify(thrown)} -> fallback`);
    }
    els = {};
    rpcImpl = async () => { throw new Error("net down"); };
    await fns[fn]();
    assert.ok(shown(el).includes("net down"), `${fn}: thrown Error message preserved`);
  }
  n++; console.log(`ok ${n} - 4 loaders re-executed: valid identical, non-string message -> fallback`);
})();

console.log(`admin-loader-error-message-honesty: ${n}/${n} PASS`);
