// Receipt-verify shape honesty (2026-12-31 q30 2136): both verify
// handlers trusted vr.data.valid loosely — truthy non-boolean or a
// different signature rendered "✓ Signature valid", malformed data
// falsely claimed tampering, null/thrown left no message. Only the
// exact {valid:boolean, signature} shape naming the shown receipt
// earns a verdict now; anything else is unconfirmed.
// Run: node supabase/functions/_tests/node/receipt-verify-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function receiptVerifyOutcome(vr, receipt){");
const end = html.indexOf("\n  var _lastReceipt", start);
assert.ok(start > 0 && end > start);
const factory = new Function(html.slice(start, end) +
  "\nreturn {receiptVerifyOutcome, renderReceiptVerify};");
const { receiptVerifyOutcome, renderReceiptVerify } = factory();
const receipt = { receipt_id: "r-1", signature: "sig-abc", payload: {} };
const kind = (vr) => receiptVerifyOutcome(vr, receipt).kind;
const ok = (valid, sig = "sig-abc") =>
  ({ data: { valid, signature: sig, payload: {} }, error: null });

t("valid:true + matching signature is valid", () =>
  assert.equal(kind(ok(true)), "valid"));
t("valid:false + matching signature is mismatch", () =>
  assert.equal(kind(ok(false)), "mismatch"));
t("truthy non-boolean valid is unconfirmed, not valid", () => {
  assert.equal(kind(ok("yes")), "unconfirmed");
  assert.equal(kind(ok(1)), "unconfirmed");
});
t("valid:true for another signature is unconfirmed", () =>
  assert.equal(kind(ok(true, "sig-other")), "unconfirmed"));
t("null data is unconfirmed, not a tamper alarm", () =>
  assert.equal(kind({ data: null, error: null }), "unconfirmed"));
t("string/array data is unconfirmed", () => {
  assert.equal(kind({ data: "valid", error: null }), "unconfirmed");
  assert.equal(kind({ data: [{ valid: true, signature: "sig-abc" }], error: null }), "unconfirmed");
});
t("null result is unconfirmed, no throw", () =>
  assert.equal(kind(null), "unconfirmed"));
t("error drops raw message (2027-01-01 q30 1436)", () => {
  const o = receiptVerifyOutcome({ data: null, error: { message: "Receipt not found" } }, receipt);
  assert.deepEqual(o, { kind: "error" });
});
t("error render is generic, never raw RPC text", () => {
  const out = {};
  renderReceiptVerify(out, { data: null, error: { message: "relation x does not exist" } }, receipt);
  assert.equal(out.textContent, "Could not verify — please try again.");
  assert.ok(!out.textContent.includes("relation"));
});
t("render: unconfirmed wording, never mismatch/valid", () => {
  const out = {};
  renderReceiptVerify(out, null, receipt);
  assert.match(out.textContent, /could not confirm/i);
  assert.doesNotMatch(out.textContent, /mismatch|valid —/i);
});
t("render: valid wording only on exact shape", () => {
  const out = {};
  renderReceiptVerify(out, ok(true), receipt);
  assert.match(out.textContent, /Signature valid/);
  assert.equal(out.className, "receipt-verify-result valid");
});
console.log(`${n}/${n} PASS`);
