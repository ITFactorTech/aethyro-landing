// Chat cost-shape honesty (2026-12-31 q30 1306): the streamed-reply
// cost line interpolated mc.credits / mc.model / meta.monthlySpend
// into innerHTML unescaped and called mc.inputTokens.toLocaleString()
// unguarded. Server sends well-formed values today (latent), but a
// malformed cost payload would render fake/markup cost text or throw
// into the outer catch, replacing the delivered reply with
// 'Connection error'. Now validated first; malformed = honest
// unknown-cost text, no upsell, no addSessionCost, no throw.
// Run: node supabase/functions/_tests/node/chat-cost-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("validation + escaped modelLabel present; receipt/upsell/session-cost gated", () => {
  assert.ok(chat.includes("var costOk=(mc&&typeof mc==='object'"), "costOk guard");
  assert.ok(chat.includes("Number.isInteger(mc.inputTokens)"), "tokens validated");
  assert.ok(chat.includes("intelEsc(modelLabel)"), "model label escaped");
  assert.ok(!chat.includes("tokens · '+modelLabel"), "no unescaped modelLabel");
  assert.ok(chat.includes("typeof meta.receipt.receipt_id==='string'"), "receipt id typed");
  assert.ok(chat.includes("if(costOk && mc.freeTier && mc.lockedTier)"), "upsell gated");
  assert.ok(chat.includes("if(costOk) addSessionCost(mc.credits);"), "session cost gated");
  assert.ok(chat.includes("cost update came back malformed"), "honest malformed text");
});

t("block re-executed: valid exact, markup escaped, malformed honest, no throw", () => {
  const start = chat.indexOf("if(session && meta && meta.cost && bubble.parentNode){");
  const end = chat.indexOf("if(!metaOk && bubble.parentNode){", start);
  assert.ok(start !== -1 && end > start, "cost block found");
  const block = chat.slice(start, end);
  const esc = chat.match(/function intelEsc\(s\)\{[^}]*\}/);
  assert.ok(esc, "intelEsc found");
  const run = (meta) => {
    const appended = [];
    let sessionCosts = [], freeTiers = [];
    const mkEl = () => ({
      className: "", innerHTML: "", textContent: "", type: "", children: [],
      classList: { add() {} },
      appendChild(c) { this.children.push(c); },
      querySelector: () => ({ addEventListener() {} }),
      addEventListener() {},
    });
    const bubble = { parentNode: { appendChild: (el) => appended.push(el) } };
    new Function("session", "meta", "bubble", "document", "requestAnimationFrame",
      "addSessionCost", "applyFreeTier", "showGenerationReceipt", "intelEsc",
      block)(true, meta, bubble, { createElement: mkEl }, () => {},
        (c) => sessionCosts.push(c), (f) => freeTiers.push(f), () => {},
        new Function(esc[0] + "; return intelEsc;")());
    assert.equal(appended.length, 1, "exactly one cost element appended");
    return { el: appended[0], sessionCosts, freeTiers };
  };
  const valid = { monthlySpend: 12, monthlyCap: 100, cost: {
    credits: 3, model: "sonnet", requestedModel: "auto", freeTier: false,
    inputTokens: 1234, outputTokens: 56 } };
  const v = run(valid);
  assert.equal(v.el.innerHTML,
    '<span class="mc-credits">3 credits</span><span class="mc-detail">· 1,234 in / 56 out tokens · auto→sonnet</span><span class="mc-detail">· 12/100 this month</span>');
  assert.deepEqual(v.sessionCosts, [3]);
  const markup = run({ cost: { credits: 1, model: '<img src=x onerror="pwn()">',
    inputTokens: 1, outputTokens: 1 } });
  assert.ok(markup.el.innerHTML.includes("&lt;img"), "model markup escaped");
  assert.ok(!markup.el.innerHTML.includes("<img"), "no raw markup");
  for (const bad of [
    { cost: { credits: 3, model: "sonnet" } },                       // missing tokens (old throw)
    { cost: { credits: "<b>0</b>", model: "sonnet", inputTokens: 1, outputTokens: 1 } },
    { cost: { credits: 3, model: "sonnet", inputTokens: "9", outputTokens: 1 } },
    { cost: { credits: -1, model: "sonnet", inputTokens: 1, outputTokens: 1 } },
    { cost: { credits: 3, model: 42, inputTokens: 1, outputTokens: 1 } },
    { monthlyCap: 100, monthlySpend: "<i>0</i>", cost: { credits: 3,
      model: "sonnet", inputTokens: 1, outputTokens: 1 } },
    { cost: "free" },
  ]) {
    const r = run(bad);
    assert.match(r.el.textContent, /cost update came back malformed/);
    assert.equal(r.el.innerHTML, "", "no innerHTML on malformed");
    assert.deepEqual(r.sessionCosts, [], "no session cost on malformed");
  }
  // Receipt still offered on malformed cost when receipt_id is a string.
  const rec = run({ receipt: { receipt_id: "r1" }, cost: { credits: "x" } });
  assert.equal(rec.el.children.length, 1, "receipt button still appended");
  assert.equal(rec.el.children[0].textContent, "Receipt");
});

console.log(`chat-cost-shape-honesty: ${n}/${n} PASS`);
