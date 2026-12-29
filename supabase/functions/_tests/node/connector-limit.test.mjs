// Connector rate limits (2026-12-29): connect 20/hr/user counted
// before the upstream token-validation call (guesses count), query
// 120/hr/user counted before the token-decrypt RPC; separate
// budgets; RPC error fails CLOSED (503), over cap 429.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/connector-limit.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CONNECTOR_CONNECT_MAX_PER_HOUR,
  CONNECTOR_CONNECT_RATE_LIMIT_KEY_TYPE,
  CONNECTOR_QUERY_MAX_PER_HOUR,
  CONNECTOR_QUERY_RATE_LIMIT_KEY_TYPE,
  connectorOverLimit,
  connectorWindowStart,
} from "../../_shared/connector-limit.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("caps are 20 connect / 120 query per hour, separate keys", () => {
  assert.equal(CONNECTOR_CONNECT_MAX_PER_HOUR, 20);
  assert.equal(CONNECTOR_QUERY_MAX_PER_HOUR, 120);
  assert.equal(CONNECTOR_CONNECT_RATE_LIMIT_KEY_TYPE, "connector_connect");
  assert.equal(CONNECTOR_QUERY_RATE_LIMIT_KEY_TYPE, "connector_query");
  assert.notEqual(CONNECTOR_CONNECT_RATE_LIMIT_KEY_TYPE,
    CONNECTOR_QUERY_RATE_LIMIT_KEY_TYPE);
});
await t("over only above the given cap; junk counts not over", () => {
  for (const c of [0, 1, 19, 20]) assert.equal(connectorOverLimit(c, 20), false, String(c));
  for (const c of [21, 100]) assert.equal(connectorOverLimit(c, 20), true, String(c));
  for (const c of [119, 120]) assert.equal(connectorOverLimit(c, 120), false, String(c));
  assert.equal(connectorOverLimit(121, 120), true);
  // Junk counts are not "over" (caller fails closed on RPC error).
  for (const c of [null, undefined, NaN, Infinity, "21", {}, []])
    assert.equal(connectorOverLimit(c, 20), false, JSON.stringify(c));
});
await t("window is the fixed UTC hour containing now", () => {
  assert.equal(connectorWindowStart(Date.parse("2026-12-29T02:36:48.123Z")),
    "2026-12-29T02:00:00.000Z");
  assert.equal(connectorWindowStart(Date.parse("2026-12-29T02:59:59.999Z")),
    "2026-12-29T02:00:00.000Z");
  assert.equal(connectorWindowStart(Date.parse("2026-12-29T03:00:00.000Z")),
    "2026-12-29T03:00:00.000Z");
  assert.equal(connectorWindowStart(0), "1970-01-01T00:00:00.000Z");
});
await t("connector-proxy: validation < limit < upstream; fail-closed 429", () => {
  const src = read("supabase/functions/connector-proxy/index.ts");
  // Shared helper: one increment_rate_limit call, fail-closed.
  assert.equal(src.split('supaAdmin.rpc("increment_rate_limit"').length - 1, 1);
  assert.match(src, /p_key_value: user\.id/);
  assert.match(src, /p_window_start: connectorWindowStart\(Date\.now\(\)\)/);
  assert.match(src, /if \(rlErr\) \{\s*console\.error\(`connector-proxy: \$\{label\} rate limit check failed`/s);
  assert.match(src, /return err\("Temporarily unavailable", 503\);/);
  assert.match(src, /if \(connectorOverLimit\(rlCount, max\)\) \{/);
  assert.match(src, /status: 429, headers: \{ \.\.\.CORS, "Content-Type": "application\/json", "Retry-After": "3600" \}/);
  // Connect: token-shape validation, then limit, then upstream call.
  const tokenShape = src.indexOf('if (!token) return err("token required");');
  const connectLimit = src.indexOf("CONNECTOR_CONNECT_RATE_LIMIT_KEY_TYPE, CONNECTOR_CONNECT_MAX_PER_HOUR");
  const upstream = src.indexOf('githubRequest(token, "/user")');
  assert.ok(tokenShape > -1 && connectLimit > tokenShape,
    "connect limit after token-shape validation");
  assert.ok(upstream > connectLimit,
    "connect limit counted before upstream validation (guesses count)");
  // Query: limit before token-decrypt RPC.
  const queryLimit = src.indexOf("CONNECTOR_QUERY_RATE_LIMIT_KEY_TYPE, CONNECTOR_QUERY_MAX_PER_HOUR");
  const tokenRpc = src.indexOf('supaAdmin.rpc("get_integration_token"');
  assert.ok(queryLimit > -1 && tokenRpc > queryLimit,
    "query limit counted before token-decrypt RPC");
  // disconnect/list stay uncapped: only two rateLimit call sites.
  assert.equal(src.split("await rateLimit(").length - 1, 2);
});
console.log(`PASS ${n}/${n}`);
