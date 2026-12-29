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
t("no bare Opus 5 / Sonnet 4.6 copy drift in public html + function copy", () => {
  // Bare "Claude Opus 5" is stale (product is 5.5); any minor version
  // (5.5, 5.6 news mentions, 5.10) is legitimate. Sonnet 5 bare is the
  // correct current name, so the bare-version rule is Opus-only.
  const OPUS_BARE = /Claude Opus 5(?!\.\d)/;
  for (const bad of ["Claude Opus 5 shines", "Claude Opus 5. Next", "Claude Opus 5"])
    assert.match(bad, OPUS_BARE, bad);
  for (const ok of ["Claude Opus 5.5", "Claude Opus 5.6 shipped", "Claude Opus 5.10"])
    assert.doesNotMatch(ok, OPUS_BARE, ok);
  // content/ + scripts/ are excluded from the public surface
  // (.assetsignore); drafts there must not block this guard.
  const skip = new Set(["node_modules", ".git", "content", "scripts", "_tests"]);
  const walk = (d, ext) => readdirSync(new URL(d, root), { withFileTypes: true })
    .flatMap((e) => e.isDirectory() && !skip.has(e.name)
      ? walk(`${d}${e.name}/`, ext) : e.name.endsWith(ext) ? [`${d}${e.name}`] : []);
  for (const f of [...walk("", ".html"), ...walk("supabase/functions/", ".ts")]) {
    const src = read(f);
    assert.doesNotMatch(src, OPUS_BARE, f);
    assert.doesNotMatch(src, /Claude Sonnet 4\.6/, f);
  }
});
t("developers free-API contradiction removed", () => {
  const dev = read("developers.html");
  assert.doesNotMatch(dev, /enough to try the API/);
  assert.match(dev, /API access unlocks after your first credit-pack purchase/);
});
console.log(`${n} tests passed`);
