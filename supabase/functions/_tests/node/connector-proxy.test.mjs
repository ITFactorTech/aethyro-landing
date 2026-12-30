// connector-proxy fail-loud (2026-12-29): one provider allowlist for
// connect/disconnect/query, DB errors surfaced (never "disconnected" /
// "none connected" on failure), read_file clean 422 + UTF-8 decode,
// upstream error bodies truncated, frontend disconnect checks r.ok.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/connector-proxy.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("supabase/functions/connector-proxy/index.ts");
const chat = read("app/chat.html");

t("single PROVIDERS allowlist gates all three actions", () => {
  assert.match(src, /const PROVIDERS = \["github", "notion"\];/);
  assert.equal(src.match(/!PROVIDERS\.includes\(provider\)/g).length, 3);
  assert.doesNotMatch(src, /\["github", "notion"\]\.includes/);
  // query gate precedes the token RPC
  assert.ok(src.indexOf('action === "query"') < src.indexOf("get_integration_token"));
  const q = src.slice(src.indexOf('action === "query"'));
  assert.ok(q.indexOf("PROVIDERS.includes") < q.indexOf("get_integration_token"));
});

t("disconnect/list surface DB errors, no silent success", () => {
  assert.match(src, /const \{ error: delErr \} = await supaAdmin/);
  assert.match(src, /if \(delErr\) return err\(delErr\.message, 500\);/);
  assert.match(src, /const \{ data, error: listErr \} = await supaAdmin/);
  assert.match(src, /if \(listErr\) return err\(listErr\.message, 500\);/);
});

t("errors do not echo raw provider/operation; upstream body truncated", () => {
  assert.doesNotMatch(src, /Unknown (GitHub|Notion) operation: \$\{/);
  assert.doesNotMatch(src, /Unknown provider: \$\{/);
  assert.equal(src.match(/\(await resp\.text\(\)\)\.slice\(0, 200\)/g).length, 2);
});

t("read_file guards no-inline-content and decodes UTF-8", () => {
  assert.match(src, /Array\.isArray\(file\) \|\| typeof file\.content !== "string"/);
  assert.match(src, /file\.content\.length > 1_500_000/);
  assert.match(src, /return err\("file has no inline content[^"]*", 422\);/);
  assert.match(src, /new TextDecoder\(\)\.decode\(/);
  assert.doesNotMatch(src, /\? atob\(file\.content/);
  assert.match(src, /content\.slice\(0, 20000\)/);
});

t("frontend disconnect checks r.ok before success toast", () => {
  for (const name of ["GitHub", "Notion"]) {
    const i = chat.indexOf(`showToast('${name} disconnected','ok')`);
    assert.ok(i > 0, name);
    const before = chat.slice(Math.max(0, i - 700), i);
    assert.match(before, /var d=await r\.json\(\)\.catch\(function\(\)\{ return null; \}\);/, name);
    assert.match(before, /if\(!d\|\|d\.disconnected!==true\)/, name);
    assert.match(before, /var r=await fetch\(window\.AETHYRO_FN_URL\+'\/connector-proxy'/, name);
  }
});
console.log(`${n}/${n} PASS`);
