// Share render shape honesty (2026-12-31 q30 1836): app/share.html
// trusted the get_shared_conversation RPC shape inside an async IIFE
// with no outer catch — non-array messages or a null entry threw and
// left the loading spinner forever; unknown roles were labelled
// "Aethyro", non-string title/content coerced, and an invalid
// created_at rendered "Invalid Date". Malformed payloads now show the
// retry state (server fault, not a dead link) with no partial render.
// Run: node supabase/functions/_tests/node/share-render-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const page = readFileSync(new URL("app/share.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
// Restack: main added a holographic-theme script tag after the
// page script, so slice to the first closing tag, not the last.
const script = page.slice(page.indexOf("(function(){"),
  page.indexOf("</script>", page.indexOf("(function(){")));

t("shape guards present", () => {
  assert.ok(script.includes("Array.isArray(msgs)"), "messages array-checked");
  assert.ok(script.includes("typeof m.content!=='string'"), "content checked");
  assert.ok(script.includes("isNaN(sharedAt.getTime())"), "date checked");
  assert.ok(script.includes("}catch(e){ showRetry(); }"), "outer catch");
});

function el() {
  return { style: {}, textContent: "", innerHTML: "", className: "",
    children: [], appendChild(c) { this.children.push(c); } };
}
async function run(rpcResult, { throws = false } = {}) {
  const els = {};
  for (const id of ["loading", "error", "content", "convTitle",
    "convMeta", "msgsList"]) els[id] = el();
  els.error.style.display = "none"; els.content.style.display = "none";
  els.error.textContent = "Conversation not found or no longer shared.";
  const document = { title: "", getElementById: (id) => els[id],
    createElement: () => el() };
  const window = { AETHYRO: { supabase: { rpc: async () => {
    if (throws) throw new Error("network"); return rpcResult; } } } };
  new Function("window", "document", "location", "URLSearchParams",
    script)(window, document, { search: "?t=tok" }, URLSearchParams);
  await new Promise((r) => setTimeout(r, 10));
  return { els, document };
}
const good = { title: "Hi", created_at: "2026-12-30T12:00:00Z", messages: [
  { role: "user", content: "q" }, { role: "assistant", content: "a" }] };
const RETRY = /Could not load this conversation right now/;

{ const { els, document } = await run({ data: good, error: null });
  t("happy path unchanged", () => {
    assert.equal(els.loading.style.display, "none");
    assert.equal(els.content.style.display, "");
    assert.equal(els.convTitle.textContent, "Hi");
    assert.equal(document.title, "Hi — Aethyro");
    assert.match(els.convMeta.textContent, /^2 messages · shared /);
    assert.equal(els.msgsList.children.length, 2);
  });
}
for (const bad of [null, undefined, "x", 42,
    { data: "x", error: null }, { data: [], error: null },
    { data: { messages: "abc" }, error: null },
    { data: { messages: { length: 1 } }, error: null },
    { data: { messages: [null] }, error: null },
    { data: { messages: [{ role: "system", content: "x" }] }, error: null },
    { data: { messages: [{ role: "user", content: { x: 1 } }] }, error: null },
    { data: null, error: { message: "boom" } }]) {
  const { els } = await run(bad);
  assert.equal(els.loading.style.display, "none", "spinner never hangs");
  assert.match(els.error.textContent, RETRY);
  assert.equal(els.error.style.display, "");
  assert.equal(els.content.style.display, "none", "no partial render");
  assert.equal(els.msgsList.children.length, 0);
}
t("malformed/rpc-error payloads: retry state, no partial render", () => {});

for (const empty of [{ data: null, error: null },
    { data: { messages: [] }, error: null }]) {
  const { els } = await run(empty);
  assert.equal(els.loading.style.display, "none");
  assert.equal(els.error.textContent,
    "Conversation not found or no longer shared.");
  assert.equal(els.content.style.display, "none");
}
t("null conv / empty messages keep not-found", () => {});

{ const { els } = await run(null, { throws: true });
  t("rpc throw: retry state", () => {
    assert.equal(els.loading.style.display, "none");
    assert.match(els.error.textContent, RETRY);
  });
}
{ const { els, document } = await run({ data: { title: { x: 1 },
    created_at: "not-a-date", messages: good.messages }, error: null });
  t("non-string title + invalid date fall back honestly", () => {
    assert.equal(els.convTitle.textContent, "Shared Conversation");
    assert.equal(document.title, "Shared Conversation — Aethyro");
    assert.equal(els.convMeta.textContent, "2 messages");
    assert.ok(!els.convMeta.textContent.includes("Invalid Date"));
    assert.equal(els.content.style.display, "");
  });
}
console.log(`share-render-shape-honesty: ${n}/${n} PASS`);
