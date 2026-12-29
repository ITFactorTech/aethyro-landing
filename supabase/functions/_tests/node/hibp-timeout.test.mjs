// HIBP leaked-password timeout (2026-12-28): a stalled HIBP must fail
// open at the bound, not hang the auth hook / signup / login redirect.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/hibp-timeout.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { checkHibp, HIBP_TIMEOUT_MS } from "../../_shared/hibp.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

const sha1 = createHash("sha1").update("password").digest("hex").toUpperCase();
const suffix = sha1.slice(5);
const okRes = (body) => ({ ok: true, status: 200, text: async () => body });

await t("leaked: suffix with count>0 -> true, prefix-only URL", async () => {
  let url, opts;
  const fetchFn = async (u, o) => { url = u; opts = o; return okRes(`AAAA:3\r\n${suffix}:9545824\r\n`); };
  assert.equal(await checkHibp("password", { fetchFn }), true);
  assert.equal(url, `https://api.pwnedpasswords.com/range/${sha1.slice(0, 5)}`);
  assert.ok(!url.includes(suffix), "suffix never leaves the process");
  assert.equal(opts.headers["Add-Padding"], "true");
  assert.ok(opts.signal instanceof AbortSignal);
});
await t("clean / count-0 padding / malformed lines -> false", async () => {
  assert.equal(await checkHibp("password", { fetchFn: async () => okRes("AAAA:3\r\nBBBB:0\r\n") }), false);
  assert.equal(await checkHibp("password", { fetchFn: async () => okRes(`${suffix}:0\r\n`) }), false);
  assert.equal(await checkHibp("password", { fetchFn: async () => okRes("garbage\r\n:\r\n") }), false);
});
await t("non-ok / throw / oversized body -> fail open", async () => {
  assert.equal(await checkHibp("password", { fetchFn: async () => ({ ok: false, status: 503, text: async () => "" }) }), false);
  assert.equal(await checkHibp("password", { fetchFn: async () => { throw new Error("down"); } }), false);
  const big = `${suffix}:9\r\n` + "X".repeat(300 * 1024);
  assert.equal(await checkHibp("password", { fetchFn: async () => okRes(big) }), false);
});
await t("hanging fetch aborts at the bound, fail open", async () => {
  const hang = (u, o) => new Promise((_, rej) =>
    o.signal.addEventListener("abort", () => rej(new Error("aborted"))));
  const t0 = Date.now();
  assert.equal(await checkHibp("password", { fetchFn: hang, timeoutMs: 30 }), false);
  assert.ok(Date.now() - t0 < 2000, "returned near the bound, not hung");
  assert.equal(HIBP_TIMEOUT_MS, 3000);
});
await t("slow-drip body is bounded too (timer armed through read)", async () => {
  const drip = async (u, o) => ({
    ok: true, status: 200,
    text: () => new Promise((_, rej) =>
      o.signal.addEventListener("abort", () => rej(new Error("aborted")))),
  });
  assert.equal(await checkHibp("password", { fetchFn: drip, timeoutMs: 30 }), false);
});
await t("hook + both pages carry the bound, no bare HIBP fetch", () => {
  const hook = read("supabase/functions/check-leaked-password/index.ts");
  assert.match(hook, /import \{ checkHibp \} from "\.\.\/_shared\/hibp\.ts"/);
  assert.doesNotMatch(hook, /api\.pwnedpasswords\.com/);
  for (const page of ["app/signup.html", "app/login.html"]) {
    const src = read(page);
    assert.match(src, /new AbortController\(\)/, page);
    assert.match(src, /setTimeout\(function\(\)\{ctrl\.abort\(\);\},3000\)/, page);
    assert.match(src, /finally\{ if\(timer\) clearTimeout\(timer\); \}/, page);
    assert.doesNotMatch(src, /fetch\('https:\/\/api\.pwnedpasswords\.com\/range\/'\+prefix,\{headers/, page);
  }
});
console.log(`PASS ${n}/${n}`);
