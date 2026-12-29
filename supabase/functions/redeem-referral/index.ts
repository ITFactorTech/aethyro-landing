// CORS locked to aethyro.com (+ preview subdomains); was a bare "*". See
// chat/index.ts v48's comment for the rationale.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import { chargeCreditsWith } from "../_shared/billing.ts";
import { normalizeReferralCode } from "../_shared/referral-code.ts";
import { referralOverLimit, referralWindowStart } from "../_shared/referral-limit.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const BONUS = 100;
const MAX_AGE_HOURS = 72;

const ALLOWED_ORIGINS = ["https://aethyro.com", "https://www.aethyro.com"];
const PREVIEW_ORIGIN_RE = /^https:\/\/[a-z0-9-]+-aethyro-landing\.[a-z0-9-]+\.workers\.dev$/;
function corsHeadersFor(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) || PREVIEW_ORIGIN_RE.test(origin)
    ? origin
    : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
  };
}

serve(async (req: Request) => {
  const CORS = corsHeadersFor(req);
  function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json", ...CORS },
    });
  }
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Unauthorized" }, 401);

  // Resolve caller identity
  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: { user }, error: authErr } = await userClient.auth.getUser();
  if (authErr || !user) return json({ error: "Unauthorized" }, 401);

  // Parse body. Shape-gate the code (8 uppercase hex, see
  // _shared/referral-code.ts) but do not reject yet: the
  // existing-event heal below needs no code, and a stranded-grant
  // retry must heal even if the code it carries is garbled/missing.
  let code: string | null;
  try {
    const body = await req.json();
    code = normalizeReferralCode(
      body && typeof body === "object" ? body.code : undefined,
    );
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  // Grant both bonuses idempotently (2026-12-28 draft): deterministic
  // charge_ids mean a re-attempt after a lost/failed grant lands each
  // 100cr exactly once (23505 = already granted), never twice.
  async function grantBoth(referrerId: string): Promise<boolean> {
    const grants = await Promise.all([
      chargeCreditsWith(admin, {
        user_id: referrerId, delta: BONUS, reason: "referral_bonus",
        charge_id: `referral:${user.id}:referrer`,
        metadata: { referee_user_id: user.id },
      }),
      chargeCreditsWith(admin, {
        user_id: user.id, delta: BONUS, reason: "referral_bonus",
        charge_id: `referral:${user.id}:referee`,
        metadata: { referrer_user_id: referrerId },
      }),
    ]);
    return grants.every((g) => g.ok);
  }

  // Self-heal (2026-12-28 draft): the event row is inserted BEFORE grants
  // (UNIQUE referee = anti-double-redeem), so a grant failure used to
  // consume the redemption and strand both bonuses forever -- every retry
  // hit 409. An existing event proves the age/blocked/code checks passed
  // when it was recorded, so heal first, before those checks: re-attempt
  // the idempotent grants, then report already-redeemed.
  const { data: existingEvent, error: existingErr } = await admin
    .from("referral_events")
    .select("id, referrer_user_id")
    .eq("referee_user_id", user.id)
    .maybeSingle();
  if (existingErr) {
    console.error("redeem-referral: existing-event lookup failed", existingErr.message);
    return json({ error: "Temporarily unavailable" }, 503);
  }
  if (existingEvent) {
    const healed = await grantBoth(existingEvent.referrer_user_id);
    return json(
      { error: "You have already redeemed a referral code", credits_applied: healed },
      409,
    );
  }

  // Malformed code (non-string / not 8 uppercase hex) can never match
  // a stored code — reject without a DB lookup. Valid-shape unknown
  // codes still get the 404 below.
  if (!code) return json({ error: "Invalid referral code" }, 400);

  // Enforce 72-hour account age window
  const ageMs = Date.now() - new Date(user.created_at).getTime();
  if (ageMs > MAX_AGE_HOURS * 3600 * 1000) {
    return json({ error: "Referral codes must be redeemed within 72 hours of signup" }, 400);
  }

  // Blocked bonus domains (bonus_blocked_domains): no referral credit for
  // either side. Checked before any event/credit row is written. Fails
  // closed if the lookup errors.
  {
    const domain = (user.email ?? "").split("@")[1]?.toLowerCase() ?? "";
    if (domain) {
      const { data: blocked, error: blockedErr } = await admin
        .from("bonus_blocked_domains")
        .select("domain")
        .eq("domain", domain)
        .maybeSingle();
      if (blockedErr) {
        console.error("redeem-referral: blocklist lookup failed", blockedErr.message);
        return json({ error: "Temporarily unavailable" }, 503);
      }
      if (blocked) return json({ error: "Referral credits are not available for this account" }, 403);
    }
  }

  // Attempt rate limit (2026-12-28 draft): 10/hour/user via the shared
  // increment_rate_limit counter, counted BEFORE lookup so unknown and
  // self-referral guesses count too. After the heal above, so a
  // stranded-grant retry is never rate-limited. Fails CLOSED on RPC
  // error (unlike chat's fail-open): this endpoint mints credits, and
  // a legit user can simply retry.
  {
    const { data: rlCount, error: rlErr } = await admin.rpc("increment_rate_limit", {
      p_key_type: "referral_redeem",
      p_key_value: user.id,
      p_window_start: referralWindowStart(Date.now()),
    });
    if (rlErr) {
      console.error("redeem-referral: rate limit check failed", rlErr.message);
      return json({ error: "Temporarily unavailable" }, 503);
    }
    if (referralOverLimit(rlCount)) {
      return new Response(
        JSON.stringify({ error: "Too many referral attempts, please try again later" }),
        { status: 429, headers: { "Content-Type": "application/json", "Retry-After": "3600", ...CORS } },
      );
    }
  }

  // Look up the referral code
  const { data: codeRow, error: codeErr } = await admin
    .from("referral_codes")
    .select("user_id")
    .eq("code", code)
    .single();
  // PGRST116 = zero rows: genuinely unknown code. Any other error is
  // our outage, not the user's code -- log + 503 so they retry instead
  // of being told a valid code is invalid (2026-12-29 draft).
  if (codeErr && codeErr.code !== "PGRST116") {
    console.error("redeem-referral: code lookup failed", codeErr.message);
    return json({ error: "Temporarily unavailable" }, 503);
  }
  if (!codeRow) return json({ error: "Invalid referral code" }, 404);

  const referrerId = codeRow.user_id;

  // No self-referral
  if (referrerId === user.id) return json({ error: "Cannot redeem your own referral code" }, 400);

  // Record event — UNIQUE on referee_user_id guards against races. A race
  // loser (23505) heals with the WINNER's referrer id, not its own code's:
  // the stored event is the redemption of record.
  const { error: eventErr } = await admin
    .from("referral_events")
    .insert({ referrer_user_id: referrerId, referee_user_id: user.id });
  if (eventErr) {
    if (eventErr.code === "23505") {
      const { data: winner, error: winnerErr } = await admin
        .from("referral_events")
        .select("referrer_user_id")
        .eq("referee_user_id", user.id)
        .maybeSingle();
      if (winnerErr) console.error("redeem-referral: race-winner lookup failed", winnerErr.message);
      const healed = winner ? await grantBoth(winner.referrer_user_id) : false;
      return json({ error: "Referral already redeemed", credits_applied: healed }, 409);
    }
    console.error("referral_events insert", eventErr);
    return json({ error: "Failed to record referral" }, 500);
  }

  // Grant credits to both parties. On failure the event stays recorded and
  // any retry heals via the existing-event path above -- say so instead of
  // the old dead-end "contact support".
  if (!(await grantBoth(referrerId))) {
    return json({ error: "Credits could not be applied yet; retry to complete your referral bonus" }, 500);
  }

  return json({ success: true, credits_added: BONUS });
});
