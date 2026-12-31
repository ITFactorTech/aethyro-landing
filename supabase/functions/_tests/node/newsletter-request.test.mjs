// Newsletter request guards (2026-12-29): present-but-empty test_to
// must never become a full-list broadcast; recipient load fails loud
// and signups are paged past PostgREST max-rows.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/newsletter-request.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  cleanRecipients, isEmailAddress, isValidSlug, MAX_NEWSLETTER_BODY_CHARS,
  parseNewsletterRequest, SIGNUP_PAGE_SIZE, SUBSCRIBER_PAGE_SIZE,
} from "../../_shared/newsletter-request.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("absent test_to broadcasts; valid test_to is a test send", () => {
  assert.deepEqual(parseNewsletterRequest({ slug: "issue-1" }),
    { ok: true, slug: "issue-1", testTo: null });
  assert.deepEqual(parseNewsletterRequest({ slug: "issue-1", test_to: " a@b.co " }),
    { ok: true, slug: "issue-1", testTo: "a@b.co" });
});
await t("present-but-invalid test_to is rejected, never a broadcast", () => {
  for (const bad of ["", "   ", null, 42, {}, "not-an-email", "a@b",
    "a@b.co,c@d.co", "a b@c.co", "a@@b.co", "@b.co", "a@.co", "a@b..co",
    `${"a".repeat(250)}@b.co`]) {
    const r = parseNewsletterRequest({ slug: "issue-1", test_to: bad });
    assert.equal(r.ok, false, JSON.stringify(bad));
  }
});
await t("slug bounds: type, length, no whitespace/control", () => {
  assert.equal(isValidSlug("weekly-dispatch-december-28-2026"), true);
  for (const bad of ["", "a b", "a\nb", "x".repeat(201), null, 7, undefined])
    assert.equal(isValidSlug(bad), false, JSON.stringify(bad));
  assert.equal(parseNewsletterRequest(null).ok, false);
  assert.equal(parseNewsletterRequest([]).ok, false);
  assert.equal(parseNewsletterRequest({}).ok, false);
});
await t("email shape: separators and junk rejected", () => {
  assert.equal(isEmailAddress("terry@example.com"), true);
  for (const bad of ["a@b.co;evil@x.co", "<a@b.co>", '"a"@b.co', "a@b.co\nBcc: x@y.co"])
    assert.equal(isEmailAddress(bad), false, bad);
});
await t("cleanRecipients: trim, drop junk, case-insensitive dedupe", () => {
  const { recipients, dropped } = cleanRecipients(
    [" A@b.co ", "a@B.co", "junk", null, "", "c@d.co"]);
  assert.deepEqual(recipients, ["A@b.co", "c@d.co"]);
  assert.equal(dropped, 3);
});
const src = read("supabase/functions/send-newsletter/index.ts");
await t("wiring: body cap < parse < validate < DB < claim < Resend", () => {
  const capAt = src.indexOf("MAX_NEWSLETTER_BODY_CHARS");
  const parseAt = src.indexOf("parseNewsletterRequest(parsedBody)");
  const issueAt = src.indexOf('.from("newsletter_issues")');
  const claimAt = src.indexOf(".update({ broadcast_claimed_at: claimTs })");
  const resendAt = src.indexOf("https://api.resend.com/emails/batch");
  assert.ok(capAt > 0 && capAt < parseAt && parseAt < issueAt &&
    issueAt < claimAt && claimAt < resendAt);
  assert.match(src, /request body too large" \}, 413\)/);
  assert.match(src, /invalid JSON" \}, 400\)/);
  assert.doesNotMatch(src, /if \(test_to\)|if \(!test_to\)/);
});
await t("fail-loud loads + paged signups, claim still test-exempt", () => {
  assert.match(src, /maybeSingle\(\)/);
  assert.match(src, /issue load failed" \}, 503\)/);
  assert.equal((src.match(/recipient load failed" \}, 503\)/g) ?? []).length, 6); // +2 signup exact-count guards (1906)
  assert.match(src, /\.order\("email", \{ ascending: true \}\)\s*\n\s*\.range\(from, from \+ SIGNUP_PAGE_SIZE - 1\)/);
  assert.match(src, /if \(page\.length < SIGNUP_PAGE_SIZE\) break;/);
  // Premium RPC paged the same way, exact-count integrity before claim.
  assert.match(src, /admin\.rpc\("active_subscriber_emails", \{\}, \{ count: "exact" \}\)\s*\n\s*\.order\("email", \{ ascending: true \}\)\s*\n\s*\.range\(from, from \+ SUBSCRIBER_PAGE_SIZE - 1\)/);
  assert.match(src, /if \(page\.length < SUBSCRIBER_PAGE_SIZE\) break;/);
  assert.match(src, /subscriber total changed mid-load/);
  assert.match(src, /rawRecipients\.length !== expected/);
  assert.ok(src.indexOf("rawRecipients.length !== expected") <
    src.indexOf(".update({ broadcast_claimed_at: claimTs })"));
  assert.equal(SUBSCRIBER_PAGE_SIZE, 1000);
  assert.match(src, /if \(!testTo\) \{\n\s+claimTs = new Date\(\)\.toISOString\(\);/);
  assert.equal(SIGNUP_PAGE_SIZE, 1000);
  assert.equal(MAX_NEWSLETTER_BODY_CHARS, 4096);
});
console.log(`PASS ${n}/${n}`);
