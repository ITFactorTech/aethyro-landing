// Reset LOADERR honesty (2026-12-31 q30 1236): reset.html was the sole
// auth page interpolating window.AETHYRO_LOADERR into innerHTML;
// signup/login/forgot/confirm all route it through textContent, and
// dashboard fail() was escaped at 1206. LOADERR is a static config.js
// string today, so the sink was latent: any future markup-bearing
// message would render as HTML instead of the literal reason. Now the
// existing loadingState children get textContent, same visible text.
// Run: node supabase/functions/_tests/node/reset-loaderr-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const reset = readFileSync(new URL("app/reset.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("no innerHTML interpolation of LOADERR; textContent with same fallback", () => {
  assert.ok(!reset.includes("innerHTML"), "innerHTML gone from reset.html");
  assert.ok(reset.includes("ls.querySelector('h1').textContent='Error'"),
    "heading via textContent");
  assert.ok(reset.includes(
    "ls.querySelector('p').textContent=window.AETHYRO_LOADERR||'App failed to load.'"),
    "LOADERR via textContent, fallback unchanged");
  // loadingState markup the selectors rely on is still in the HTML.
  assert.match(reset, /<div id="loadingState">\s*<h1>[^<]*<\/h1>\s*<p class="sub">/);
});

t("guard re-executed: static exact, markup literal, fallback on missing", () => {
  const m = reset.match(/if\(!window\.AETHYRO\)\{[\s\S]*?return; \}/);
  assert.ok(m, "loaderr guard present");
  const run = (loaderr) => {
    const h1 = {}, p = {};
    let innerHTMLSet = false;
    const ls = { querySelector: (s) => (s === "h1" ? h1 : p) };
    Object.defineProperty(ls, "innerHTML",
      { set() { innerHTMLSet = true; } });
    const window = { AETHYRO_LOADERR: loaderr };
    const document = { getElementById: () => ls };
    new Function("window", "document", m[0])(window, document);
    assert.equal(innerHTMLSet, false, "innerHTML never assigned");
    return { h1: h1.textContent, p: p.textContent };
  };
  assert.deepEqual(
    run("supabase library failed to load (vendor/supabase.js)"),
    { h1: "Error", p: "supabase library failed to load (vendor/supabase.js)" });
  assert.deepEqual(run('<img src=x onerror="pwn()">'),
    { h1: "Error", p: '<img src=x onerror="pwn()">' });
  assert.deepEqual(run("&lt;already&gt; & <b>bold</b>"),
    { h1: "Error", p: "&lt;already&gt; & <b>bold</b>" });
  assert.deepEqual(run(undefined), { h1: "Error", p: "App failed to load." });
  assert.deepEqual(run(""), { h1: "Error", p: "App failed to load." });
});

console.log(`reset-loaderr-honesty: ${n}/${n} PASS`);
