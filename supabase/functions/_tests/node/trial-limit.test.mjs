// Trial-chat abuse bound (2026-12-28): last-XFF bucket, IPv6 /64,
// global daily cap before provider spend.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/trial-limit.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const { clientIpBucket } = await import(new URL("supabase/functions/_shared/trial-limit.ts", root).href);

await t("G1 spoofed first entries ignored; same last -> same bucket", () => {
  assert.equal(clientIpBucket("1.1.1.1, 203.0.113.9"), "203.0.113.9");
  assert.equal(clientIpBucket("9.9.9.9, 8.8.8.8, 203.0.113.9"), "203.0.113.9");
  assert.equal(clientIpBucket("203.0.113.9"), "203.0.113.9");
  assert.equal(clientIpBucket("203.000.113.009"), "203.0.113.9");
  assert.equal(clientIpBucket("203.0.113.9:51234"), "203.0.113.9");
});
await t("G1 IPv6 folds to /64; rotation inside allocation shares bucket", () => {
  assert.equal(clientIpBucket("2001:db8:1:2:3:4:5:6"), "2001:0db8:0001:0002::/64");
  assert.equal(clientIpBucket("2001:db8:1:2:ffff::1"), "2001:0db8:0001:0002::/64");
  assert.notEqual(clientIpBucket("2001:db8:1:3::1"), clientIpBucket("2001:db8:1:2::1"));
  assert.equal(clientIpBucket("[2001:db8::1]:443"), "2001:0db8:0000:0000::/64");
  assert.equal(clientIpBucket("fe80::1%eth0"), "fe80:0000:0000:0000::/64");
});
await t("G1 IPv4-mapped IPv6 buckets as IPv4", () => {
  assert.equal(clientIpBucket("::ffff:203.0.113.9"), "203.0.113.9");
  assert.equal(clientIpBucket("1.1.1.1, ::ffff:203.0.113.9"), "203.0.113.9");
});
await t("G1 garbage/empty/null -> shared unknown (fail closed)", () => {
  for (const bad of [null, "", "  ", "not-an-ip", "999.1.1.1", "1.2.3", "2001:::1", "gggg::1", "[::1"])
    assert.equal(clientIpBucket(bad), "unknown", String(bad));
});
await t("G2 wiring: bucket import, no first-entry key, global cap pre-spend", () => {
  const src = read("supabase/functions/trial-chat/index.ts");
  assert.match(src, /import \{ clientIpBucket \} from "\.\.\/_shared\/trial-limit\.ts";/);
  assert.doesNotMatch(src, /split\(","\)\[0\]/);
  assert.match(src, /const DAILY_LIMIT_PER_IP = 3;/);
  assert.match(src, /const DAILY_LIMIT_GLOBAL = 300;/);
  assert.match(src, /p_ip: GLOBAL_BUCKET/);
  assert.ok(src.indexOf("GLOBAL_BUCKET") < src.indexOf("completeFreeTier(supabase"));
  assert.ok(src.indexOf("increment_trial_usage") < src.indexOf("completeFreeTier(supabase"));
  assert.match(src, /status: 405/);
  assert.match(src, /status: 413/);
  assert.match(src, /typeof body\.message === "string"/);
});
console.log(`trial-limit ${n}/${n} PASS`);
