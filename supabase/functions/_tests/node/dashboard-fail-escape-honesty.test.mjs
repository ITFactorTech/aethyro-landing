// Dashboard fail() escape honesty (2026-12-31 q30 1206): fail(m)
// concatenated m unescaped into innerHTML; m can carry a server/library
// error message verbatim (init catch), so markup in it rendered as HTML
// instead of literal text. Escape is defined inside fail() — teamEsc is
// declared later, after fail's early callers can fire. Plain messages
// render byte-identical.
// Run: node supabase/functions/_tests/node/dashboard-fail-escape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("escaped concatenation present; raw form gone; no teamEsc reliance", () => {
  assert.ok(dash.includes("'+escM+'<br>"), "escM concatenated");
  assert.ok(!dash.includes("'+m+'"), "raw m concatenation gone");
  const failBody = dash.match(/function fail\(m\)\{[\s\S]*?\n  \}/);
  assert.ok(failBody, "fail present");
  assert.ok(failBody[0].includes("var escM=String(m==null?'':m)"),
    "escape defined inside fail");
  assert.ok(!failBody[0].includes("teamEsc("),
    "fail must not call later-declared teamEsc");
  // & escaped first, so pre-existing entities display literally.
  assert.ok(failBody[0].indexOf("replace(/&/g") <
            failBody[0].indexOf("replace(/</g"), "& first");
});

t("escape re-executed: plain exact, markup/entity/quotes escaped", () => {
  const m = dash.match(/var escM=(String\(m==null\?'':m\)[\s\S]*?);\n    if\(l\)/);
  assert.ok(m, "escM expression present");
  const esc = (v) => eval(m[1].replace(/\bm\b/g, "v"));
  assert.equal(esc("timed out reaching the server (network/firewall?)"),
    "timed out reaching the server (network/firewall?)");
  assert.equal(esc("unknown error"), "unknown error");
  assert.equal(esc('<img src=x onerror="pwn()">'),
    "&lt;img src=x onerror=&quot;pwn()&quot;&gt;");
  assert.equal(esc("<b>bold</b> & 'quoted'"),
    "&lt;b&gt;bold&lt;/b&gt; &amp; &#39;quoted&#39;");
  assert.equal(esc("&lt;already&gt;"), "&amp;lt;already&amp;gt;");
  assert.equal(esc(null), "");
  assert.equal(esc(undefined), "");
});

console.log(`dashboard-fail-escape-honesty: ${n}/${n} PASS`);
