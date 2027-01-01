// Routines row shape honesty (2026-12-31 q30 1906): routines.html
// validated the gallery payload was an array but trusted row shape —
// fork_count reached innerHTML unescaped, id reached a quoted onclick
// string unescaped, non-string name/prompt/model coerced, and a
// non-string schedule threw in cronHuman. Malformed rows now throw
// into init's catch: couldn't-load, starters shown, no partial cards.
// Run: node supabase/functions/_tests/node/routines-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const page = readFileSync(new URL("routines.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
// Restack: main added a holographic-theme script tag after the
// page script, so slice to the first closing tag, not the last.
const script = page.slice(page.indexOf("(function(){"),
  page.indexOf("</script>", page.indexOf("(function(){")));

t("row shape guard present before HTML built", () => {
  assert.ok(script.includes("Unexpected routine row shape"));
  assert.ok(script.indexOf("Unexpected routine row shape") <
    script.indexOf("var html = '<div class=\"grid\">'"));
});

async function run(rows) {
  const els = {};
  for (const id of ["routinesArea", "startersArea", "startersGrid"])
    els[id] = { style: {}, innerHTML: "" };
  const chain = { select: () => chain, eq: () => chain,
    order: () => chain, limit: async () => ({ data: rows, error: null }) };
  const window = { AETHYRO: { supabase: { from: () => chain } } };
  const document = { getElementById: (id) => els[id] };
  new Function("window", "document", "location", "gtag", "alert", script)(
    window, document, {}, () => {}, () => {});
  await new Promise((r) => setTimeout(r, 10));
  return els;
}
const good = { id: "123e4567-e89b-12d3-a456-426614174000",
  name: "News <b>brief</b>", prompt: "Summarize", schedule: "0 8 * * *",
  model: "sonnet", fork_count: 1 };
const FAIL = /Couldn't load community routines right now/;

{ const els = await run([good]);
  t("happy path unchanged, fields escaped", () => {
    assert.match(els.routinesArea.innerHTML, /News &lt;b&gt;brief&lt;\/b&gt;/);
    assert.match(els.routinesArea.innerHTML, /Daily at 8:00am UTC/);
    assert.match(els.routinesArea.innerHTML, /1 fork</);
    assert.ok(els.routinesArea.innerHTML.includes(
      "AETHYRO_forkAndGo('123e4567-e89b-12d3-a456-426614174000')"));
  });
}
{ const els = await run([{ ...good, model: null, fork_count: undefined }]);
  t("null model / missing fork_count keep existing fallbacks", () => {
    assert.match(els.routinesArea.innerHTML, /haiku/);
    assert.match(els.routinesArea.innerHTML, /0 forks/);
  });
}
{ const els = await run([]);
  t("valid empty still renders the empty state", () => {
    assert.match(els.routinesArea.innerHTML, /No public routines yet/);
  });
}
for (const [label, row] of [
  ["null entry", null],
  ["quote-bearing id", { ...good, id: "x');alert(1);//" }],
  ["HTML fork_count", { ...good, fork_count: "<img src=x onerror=alert(1)>" }],
  ["negative fork_count", { ...good, fork_count: -2 }],
  ["fractional fork_count", { ...good, fork_count: 1.5 }],
  ["object name", { ...good, name: {} }],
  ["numeric schedule", { ...good, schedule: 800 }],
  ["object model", { ...good, model: {} }],
]) {
  const els = await run([good, row]);
  t(`malformed row (${label}) => couldn't-load, no partial cards`, () => {
    assert.match(els.routinesArea.innerHTML, FAIL);
    assert.doesNotMatch(els.routinesArea.innerHTML, /rcard/);
    assert.equal(els.startersArea.style.display, "");
  });
}
console.log(`${n}/${n} PASS`);
