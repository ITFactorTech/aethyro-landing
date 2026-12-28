// Connector path bound (2026-12-28): traversal/query injection rejected
// before provider call in chat tools + connector-proxy.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/connector-path.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const { encodeGithubRepo, encodeGithubPath, encodeNotionId, validateConnectorQuery, validateConnectorToken, CONNECTOR_CAPS } =
  await import(new URL("supabase/functions/_shared/connector-path.ts", root).href);

await t("legitimate values unchanged in meaning", () => {
  assert.equal(encodeGithubRepo("ITFactorTech/aethyro-landing"), "ITFactorTech/aethyro-landing");
  assert.equal(encodeGithubRepo("leerobber/.github"), "leerobber/.github");
  assert.equal(encodeGithubPath("src/my file #1.ts"), "src/my%20file%20%231.ts");
  assert.equal(encodeNotionId("123e4567-e89b-12d3-a456-426614174000"), "123e4567-e89b-12d3-a456-426614174000");
  assert.equal(encodeNotionId("123e4567e89b12d3a456426614174000"), "123e4567e89b12d3a456426614174000");
  assert.equal(validateConnectorQuery("repo:foo bar").ok, true);
  assert.equal(validateConnectorQuery("", true).ok, true);
  assert.equal(validateConnectorToken("  ghp_x  "), "ghp_x");
});
await t("traversal / injection rejected (old regex admitted ..)", () => {
  for (const r of ["../../user", "../x", "a/..", "a/b/c", "a/b?state=all", "a b/c", "-bad/repo", "a/", "/b", "", 42, null])
    assert.equal(encodeGithubRepo(r), null, String(r));
  for (const p of ["../../user/emails", "a/../b", "/etc/passwd", "a\\b", "a//b", "./a", "", "x".repeat(CONNECTOR_CAPS.path + 1), 42])
    assert.equal(encodeGithubPath(p), null, String(p).slice(0, 40));
  for (const id of ["../../users/me", "abc", "123e4567-e89b-12d3-a456-42661417400g", "", 42, null])
    assert.equal(encodeNotionId(id), null, String(id));
});
await t("query/token bounds, no crash on non-string", () => {
  assert.equal(validateConnectorQuery("x".repeat(CONNECTOR_CAPS.query)).ok, true);
  assert.equal(validateConnectorQuery("x".repeat(CONNECTOR_CAPS.query + 1)).status, 413);
  assert.equal(validateConnectorQuery(42).status, 400);
  assert.equal(validateConnectorQuery("").status, 400);
  assert.equal(validateConnectorToken(42), null);
  assert.equal(validateConnectorToken("x".repeat(CONNECTOR_CAPS.token + 1)), null);
});
await t("wiring: both call sites, no raw interpolation left", () => {
  const chat = read("supabase/functions/chat/index.ts");
  assert.ok(!chat.includes("GITHUB_REPO_RE"));
  assert.equal((chat.match(/encodeGithubRepo\(/g) || []).length, 5);
  assert.ok(chat.includes("encodeNotionId((blk.input as any).page_id)"));
  const proxy = read("supabase/functions/connector-proxy/index.ts");
  assert.equal((proxy.match(/encodeGithubRepo\(body\.repo\)/g) || []).length, 3);
  assert.ok(proxy.includes("validateConnectorToken(body.token)"));
  assert.ok(!proxy.includes("(body.token ||"));
  assert.ok(!chat.includes("(blk.input as any).repo;") && !proxy.includes("const repo = body.repo"));
});
console.log(`connector-path: ${n}/${n} PASS`);
