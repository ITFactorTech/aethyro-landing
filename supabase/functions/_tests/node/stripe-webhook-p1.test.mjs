// Static P1 regression checks (2026-12-28): webhook amount verification,
// charge.refunded revocation, copy drift. Run: node stripe-webhook-p1.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const hook = read("supabase/functions/stripe-webhook/index.ts");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("grantPackCredits verifies pack allowlist + credits + amount_total", () => {
  assert.match(hook, /CREDIT_PACKS\[packKey\]/);
  assert.match(hook, /credits !== pack\.credits/);
  assert.match(hook, /s\.amount_total === pack\.cents/);
  assert.match(hook, /promo_grant === "true"/);
  assert.match(hook, /credits: pack\.credits/);
});
t("charge.refunded handler revokes idempotently, proportionally", () => {
  assert.match(hook, /case "charge\.refunded"/);
  assert.match(hook, /revokeCreditsForRefund/);
  assert.match(hook, /reason: "refund"/);
  assert.match(hook, /refund:\$\{charge\.id\}:\$\{refunded\}/);
  assert.match(hook, /23505/);
  assert.match(hook, /Math\.round\(purchase\.delta \* refunded \/ charge\.amount\)/);
});
t("migration adds refund reason + unique index", () => {
  const mig = read("supabase/migrations/20261228000001_credit_ledger_refund_reason.sql");
  assert.match(mig, /'refund'/);
  assert.match(mig, /credit_ledger_refund_session_idx/);
});
t("no Opus 5 / Sonnet 4.6 copy drift in public html", () => {
  const walk = (d) => readdirSync(new URL(d, root), { withFileTypes: true })
    .flatMap((e) => e.isDirectory() && e.name !== "node_modules" && e.name !== ".git"
      ? walk(`${d}${e.name}/`) : e.name.endsWith(".html") ? [`${d}${e.name}`] : []);
  for (const f of walk("")) {
    const html = read(f);
    assert.doesNotMatch(html, /Claude Opus 5(?!\.5)/, f);
    assert.doesNotMatch(html, /Claude Sonnet 4\.6/, f);
  }
});
t("developers free-API contradiction removed", () => {
  const dev = read("developers.html");
  assert.doesNotMatch(dev, /enough to try the API/);
  assert.match(dev, /API access unlocks after your first credit-pack purchase/);
});
console.log(`${n} tests passed`);
