// Email HTML escape (2026-12-28): user/LLM-controlled values escaped
// before splicing into HTML mail; subject CRLF stripped.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/email-html.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const { escapeHtml, safeFirstName, safeSubjectPart } =
  await import(new URL("supabase/functions/_shared/email-html.ts", root).href);

await t("injection neutralized, plain text unchanged", () => {
  assert.equal(escapeHtml('<a href="https://evil.example">Top up</a>'),
    "&lt;a href=&quot;https://evil.example&quot;&gt;Top up&lt;/a&gt;");
  assert.equal(escapeHtml("<script>alert(1)</script> & 'x'"),
    "&lt;script&gt;alert(1)&lt;/script&gt; &amp; &#39;x&#39;");
  assert.equal(escapeHtml("Morning digest — 3 items"), "Morning digest — 3 items");
});
await t("safeFirstName: escaped, non-string-safe, fallback, capped", () => {
  assert.equal(safeFirstName({ first_name: "<b>Terry</b>" }, "t@x.com"), "&lt;b&gt;Terry&lt;/b&gt;");
  assert.equal(safeFirstName({ full_name: "Terry Lee" }, "t@x.com"), "Terry");
  assert.equal(safeFirstName({ full_name: 42, first_name: { x: 1 } }, "terry@x.com"), "terry");
  assert.equal(safeFirstName(null, "terry@x.com"), "terry");
  assert.equal(safeFirstName({ first_name: "  " }, "@x.com"), "there");
  assert.equal(safeFirstName({ first_name: "a".repeat(200) }, "t@x.com").length, 80);
});
await t("safeSubjectPart strips CRLF/control, caps", () => {
  assert.equal(safeSubjectPart('Digest\r\nBcc: victim@x.com'), "Digest Bcc: victim@x.com");
  assert.equal(safeSubjectPart("a".repeat(200)).length, 120);
  assert.equal(safeSubjectPart("Morning digest"), "Morning digest");
});
await t("all three senders wired, no raw metadata splice left", () => {
  for (const f of ["send-routine-result-email", "send-low-credit-email", "send-testimonial-request"]) {
    const src = read(`supabase/functions/${f}/index.ts`);
    assert.match(src, /from "\.\.\/_shared\/email-html\.ts"/, f);
    assert.match(src, /safeFirstName\(userData\.user\.user_metadata, email\)/, f);
    assert.doesNotMatch(src, /user_metadata\?\.first_name/, f);
  }
  const routine = read("supabase/functions/send-routine-result-email/index.ts");
  assert.match(routine, /escapeHtml\(resultText\.length > 600/);
  assert.equal((routine.match(/routineName = escapeHtml\(routineName\)/g) || []).length, 2);
  assert.match(routine, /safeSubjectPart\(routine_name\)/);
  assert.match(read("supabase/functions/send-low-credit-email/index.ts"),
    /typeof balance !== "number" \|\| !Number\.isFinite\(balance\)/);
});
console.log(`PASS ${n}/${n}`);
