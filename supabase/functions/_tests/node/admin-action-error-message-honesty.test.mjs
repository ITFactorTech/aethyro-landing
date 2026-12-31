// Admin action/session error-message honesty (2026-12-31 q30 0936):
// submitAdjust, init sessionError and init catch reuse loadErrMsg —
// only a non-empty string message is shown; malformed shapes get an
// honest fallback, never coerced "[object Object]"/"42"/"undefined".
// Valid string-message behavior identical.
// Run: node supabase/functions/_tests/node/admin-action-error-message-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("3 call sites use loadErrMsg; old forms gone; no unguarded .message left", () => {
  for (const s of [
    "`Request failed (${loadErrMsg(error, 'unknown error')}) — adjustment may or may not have applied. Check the balance before retrying.`",
    ": loadErrMsg(error, 'Adjustment failed.');",
    "`Could not verify your session (${loadErrMsg(sessionError, 'unknown error')}). Reload to retry.`",
    "`Failed to load admin (${loadErrMsg(err, 'unknown error')}). Reload to retry.`",
  ]) assert.ok(admin.includes(s), s);
  for (const s of ["error.message || error", ": error.message;",
                   "${sessionError.message}", "(err && err.message) || err"])
    assert.ok(!admin.includes(s), `old form gone: ${s}`);
  // Remaining `.message` (singular) uses are the two guarded helpers only.
  const uses = admin.match(/\.message\b(?!s)/g) || [];
  // 6 = 3 per helper (typeof, truthy, value), two helpers.
  assert.equal(uses.length, 6, `guarded helper uses only, got ${uses.length}`);
});

const grab = name => {
  const m = admin.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`));
  assert.ok(m, `${name} present`);
  return m[0];
};
const helper = admin.match(/const loadErrMsg = [\s\S]*?fallback;/)[0];
let rpcImpl, sessionImpl, els;
const mkEl = () => ({ innerHTML: "", textContent: "", hidden: false, style: {},
                      value: "", disabled: false, classList: { add() {}, remove() {} },
                      focus() {} });
const document = { getElementById: id => (els[id] ??= mkEl()) };
const sb = { rpc: (...a) => rpcImpl(...a),
             auth: { getSession: () => sessionImpl() } };
const window = { location: {} };
const fns = eval(`(() => {
  ${helper}
  const ADMIN_EMAIL = 'admin@example.com';
  let currentAdjustId = 'u1';
  const fmtSigned = x => String(x);
  const closeModal = () => {}, loadUsers = async () => {}, loadStats = async () => {};
  ${grab("submitAdjust")}
  ${grab("init")}
  return { submitAdjust, init };
})()`);
// init().catch handler, re-executed with a stub err.
const catchBody = admin.match(/init\(\)\.catch\(err => \{([\s\S]*?)\n\}\);/)[1];
const runCatch = err => eval(`(() => { ${helper} return err => {${catchBody}}; })()`)(err);

const bad = [{}, { message: {} }, { message: 42 }, { message: "" },
             { message: true }, "boom"];
const clean = (txt, label) => {
  assert.ok(!txt.includes("[object Object]") && !txt.includes("undefined") &&
            !/\b42\b/.test(txt), `${label}: no coerced text, got: ${txt}`);
};

await (async () => {
  // submitAdjust: returned error = not applied; thrown = unknown.
  const setup = () => { els = {}; document.getElementById("modal-amount").value = "10"; };
  setup();
  rpcImpl = async () => ({ data: null, error: { message: "Insufficient <x>" } });
  await fns.submitAdjust();
  assert.equal(els["modal-msg"].textContent, "Insufficient <x>", "valid returned exact");
  for (const err of bad) {
    setup();
    rpcImpl = async () => ({ data: null, error: err });
    await fns.submitAdjust();
    assert.equal(els["modal-msg"].textContent, "Adjustment failed.",
      `returned ${JSON.stringify(err)} -> fallback`);
    assert.ok(!els["modal-msg"].textContent.includes("may or may not"),
      "returned branch must not imply unknown");
  }
  setup();
  rpcImpl = async () => { throw new Error("net down"); };
  await fns.submitAdjust();
  assert.ok(els["modal-msg"].textContent.includes("Request failed (net down) — adjustment may or may not have applied."),
    `thrown Error preserved, got: ${els["modal-msg"].textContent}`);
  for (const err of bad) {
    setup();
    rpcImpl = async () => { throw err; };
    await fns.submitAdjust();
    assert.ok(els["modal-msg"].textContent.includes("Request failed (unknown error) — adjustment may or may not have applied. Check the balance before retrying."),
      `thrown ${JSON.stringify(err)} -> unknown error, got: ${els["modal-msg"].textContent}`);
    clean(els["modal-msg"].textContent, "submitAdjust thrown");
  }

  // init: sessionError malformed -> unknown error, error screen shown.
  els = {};
  sessionImpl = async () => ({ data: { session: null }, error: { message: "auth down" } });
  await fns.init();
  assert.equal(els["error-msg"].textContent,
    "Could not verify your session (auth down). Reload to retry.", "valid sessionError exact");
  for (const err of bad) {
    els = {};
    sessionImpl = async () => ({ data: { session: null }, error: err });
    await fns.init();
    assert.equal(els["error-msg"].textContent,
      "Could not verify your session (unknown error). Reload to retry.",
      `sessionError ${JSON.stringify(err)} -> unknown error`);
    assert.equal(els["error-screen"].hidden, false, "error screen shown");
  }

  // init catch handler.
  els = {}; runCatch(new Error("boom load"));
  assert.equal(els["error-msg"].textContent,
    "Failed to load admin (boom load). Reload to retry.", "valid catch exact");
  for (const err of bad) {
    els = {}; runCatch(err);
    assert.equal(els["error-msg"].textContent,
      "Failed to load admin (unknown error). Reload to retry.",
      `catch ${JSON.stringify(err)} -> unknown error`);
  }
  n++; console.log(`ok ${n} - submitAdjust/init/catch re-executed: valid identical, malformed -> fallback`);
})();

console.log(`admin-action-error-message-honesty: ${n}/${n} PASS`);
