import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import { CREDIT_PACKS } from "../_shared/packs.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2024-04-10" });
const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET")!;

// stripe_customer_id lives on `profiles` (unique), NOT on `subscriptions`.
// subscriptions columns: user_id, plan, status, trial_ends_at, current_period_end,
// stripe_subscription_id, stripe_price_id, created_at, updated_at.
// status constraint: trialing | active | past_due | canceled | expired  (one 'l')

// Postgres errors that can never succeed on retry (user deleted -> FK 23503,
// CHECK 23514, NOT NULL 23502, data exceptions 22xxx). Everything else
// (connection failures carry no code; 40001, 57014, 5xx, ...) is treated as
// transient so Stripe retries the delivery.
function isPermanentDbError(code?: string | null): boolean {
  return !!code && (code === "23503" || code === "23514" || code === "23502" || code.startsWith("22"));
}

// Non-grant side effects (setup/subscription sync) used to log DB errors
// and return 200, so one transient failure lost the state permanently
// (2026-12-29). Same contract as grantCredits: permanent errors log for
// manual review and return; transient errors THROW so Stripe re-delivers.
// Every write guarded this way is idempotent under re-delivery
// (same-value update, upsert on user_id, customers.update same PM).
function throwIfTransient(label: string, error: { code?: string | null; message: string } | null) {
  if (!error) return;
  if (isPermanentDbError(error.code)) {
    console.error(`${label} permanently failed (manual review needed)`, {
      code: error.code, message: error.message,
    });
    return;
  }
  throw new Error(`${label} failed: ${error.message}`);
}

// Insert one purchase ledger row for money Stripe has actually settled.
//
// Safe to call more than once for the same Stripe id: credit_ledger has a
// partial unique index on stripe_session_id WHERE reason = 'purchase', so a
// duplicate delivery (or the inline auto-topup grant racing this recovery
// path) raises 23505 and is treated as success.
//
// Retry semantics (2026-11-06): a TRANSIENT failure (buyer lookup or ledger
// insert) now THROWS so the handler returns 500 and Stripe re-delivers for
// days, instead of being swallowed and 200'd -- previously a paid purchase
// whose insert failed once was silently lost. PERMANENT problems (buyer
// profile gone, constraint violation) are logged loudly for manual review and
// return normally (200): retrying them forever can never help and would get
// the endpoint auto-disabled by Stripe.
async function grantCredits(opts: {
  userId: string; credits: number; stripeId: string; metadata: Record<string, unknown>;
}) {
  // Stamp the buyer's current team, if any, so a purchase by any team
  // member feeds the shared pool get_credit_balance() understands.
  const { data: buyer, error: buyerErr } = await supabase.from("profiles")
    .select("team_id").eq("id", opts.userId).single();
  if (buyerErr) {
    if (buyerErr.code === "PGRST116") { // zero rows: buyer deleted their account
      console.error("PAID but cannot credit: buyer profile not found (manual review needed)", {
        stripe_id: opts.stripeId, user: opts.userId, credits: opts.credits,
      });
      return;
    }
    throw new Error(`buyer profile lookup failed for ${opts.stripeId}: ${buyerErr.message}`);
  }

  const { error } = await supabase.from("credit_ledger").insert({
    user_id: opts.userId,
    delta: opts.credits,
    reason: "purchase",
    stripe_session_id: opts.stripeId,
    team_id: buyer?.team_id ?? null,
    metadata: opts.metadata,
  });
  // 23505 = unique_violation (duplicate delivery) — idempotent, not an error
  if (!error || error.code === "23505") return;
  if (isPermanentDbError(error.code)) {
    console.error("PAID but credit grant permanently failed (manual review needed)", {
      stripe_id: opts.stripeId, user: opts.userId, credits: opts.credits, code: error.code, message: error.message,
    });
    return;
  }
  throw new Error(`credit grant failed for ${opts.stripeId}: ${error.message}`);
}

// Grant the credits a one-time pack Checkout session paid for.
// P1 hardening (2026-12-28): never trust metadata.credits / amount alone.
// The pack key must be allowlisted, metadata credits must equal the pack,
// and amount_total must equal the pack price in cents. A 100%-promo /
// no_payment_required session grants ONLY with explicit metadata
// promo_grant=true (set server-side at session creation, never by client);
// discounted-but-nonzero totals are manual-review, not silently granted.
async function grantPackCredits(s: Stripe.Checkout.Session) {
  const userId = s.metadata?.supabase_user_id;
  const packKey = s.metadata?.credit_pack ?? "";
  const pack = Object.hasOwn(CREDIT_PACKS, packKey) ? CREDIT_PACKS[packKey] : undefined;
  const credits = parseInt(s.metadata?.credits ?? "0", 10);
  const promoGrant = s.metadata?.promo_grant === "true" &&
    s.payment_status === "no_payment_required" && (s.amount_total ?? 0) === 0;
  if (!userId || !pack || credits !== pack.credits ||
      !(s.amount_total === pack.cents || promoGrant)) {
    console.error("credit pack session failed amount/pack verification (manual review needed)", {
      session: s.id, has_user: !!userId, pack: packKey,
      metadata_credits: s.metadata?.credits, amount_total: s.amount_total,
      expected_cents: pack?.cents ?? null, payment_status: s.payment_status,
    });
    return;
  }
  await grantCredits({
    userId, credits: pack.credits, stripeId: s.id,
    metadata: { credit_pack: packKey, amount_total: s.amount_total, promo_grant: promoGrant },
  });
}

// Revoke credits proportionally when a pack charge is refunded.
// Idempotent: ledger row reason='refund', stripe_session_id =
// `refund:<charge_id>:<cumulative_amount_refunded>` with a partial unique
// index (migration 20261228000001) -- duplicate delivery raises 23505.
// Partial refunds revoke incrementally toward round(credits*refunded/amount),
// capped at the original grant; already-revoked rows are summed first.
async function revokeCreditsForRefund(charge: Stripe.Charge) {
  const refunded = charge.amount_refunded ?? 0;
  if (!(refunded > 0) || !(charge.amount > 0)) return;
  const piId = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  const candidateIds: string[] = piId ? [piId] : [];
  if (piId) {
    const sessions = await stripe.checkout.sessions.list({ payment_intent: piId, limit: 10 });
    for (const s of sessions.data) candidateIds.push(s.id);
  }
  if (!candidateIds.length) {
    console.error("refund with no payment_intent (manual review needed)", { charge: charge.id });
    return;
  }
  const { data: purchases, error: lookupErr } = await supabase.from("credit_ledger")
    .select("user_id, delta, stripe_session_id, team_id")
    .eq("reason", "purchase").in("stripe_session_id", candidateIds);
  if (lookupErr) throw new Error(`refund purchase lookup failed for ${charge.id}: ${lookupErr.message}`);
  if (!purchases?.length) {
    // Subscription / non-pack refund: nothing granted here, nothing to revoke.
    console.log("refund has no pack purchase ledger row; no credits to revoke", { charge: charge.id });
    return;
  }
  for (const purchase of purchases) {
    const target = Math.min(purchase.delta, Math.round(purchase.delta * refunded / charge.amount));
    const { data: prior, error: priorErr } = await supabase.from("credit_ledger")
      .select("delta").eq("reason", "refund")
      .eq("metadata->>original_stripe_id", purchase.stripe_session_id);
    if (priorErr) throw new Error(`refund prior lookup failed for ${charge.id}: ${priorErr.message}`);
    const already = (prior ?? []).reduce((sum, r) => sum + Math.abs(r.delta), 0);
    const revoke = target - already;
    if (!(revoke > 0)) continue;
    const { error } = await supabase.from("credit_ledger").insert({
      user_id: purchase.user_id,
      delta: -revoke,
      reason: "refund",
      stripe_session_id: `refund:${charge.id}:${refunded}`,
      team_id: purchase.team_id ?? null,
      metadata: {
        original_stripe_id: purchase.stripe_session_id,
        charge_id: charge.id, amount_refunded: refunded, charge_amount: charge.amount,
      },
    });
    if (!error || error.code === "23505") continue; // duplicate delivery
    if (isPermanentDbError(error.code)) {
      console.error("refund credit revocation permanently failed (manual review needed)", {
        charge: charge.id, code: error.code, message: error.message,
      });
      continue;
    }
    throw new Error(`refund revocation failed for ${charge.id}: ${error.message}`);
  }
}

serve(async (req) => {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature")!;

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, sig, webhookSecret);
  } catch (err) {
    return new Response(`Webhook error: ${err.message}`, { status: 400 });
  }

  try {
    switch (event.type) {
      // Klarna, Cash App and other delayed-notification methods complete the
      // session before the money settles: checkout.session.completed arrives
      // with payment_status 'unpaid' and the payment can still fail. Only grant
      // once it has actually settled; the async_payment_* events below carry
      // the real outcome for those.
      case "checkout.session.async_payment_succeeded": {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.mode === "payment" && s.metadata?.credit_pack) await grantPackCredits(s);
        break;
      }

      // Recovery path for auto-topup charges (auto-topup-charge/index.ts). That
      // function grants inline right after a successful off-session charge; if
      // the inline grant fails (or the PaymentIntent settles later, e.g.
      // status 'processing'), THIS event is the durable retry -- Stripe
      // re-delivers until it returns 2xx. Idempotent against the inline grant via
      // the same unique index (stripe_session_id = the pi_ id). Only auto-topup
      // PaymentIntents (metadata.auto_topup) are handled: Checkout-created
      // PaymentIntents are credited through their session events above and must
      // not be double-granted here. Requires the Stripe webhook endpoint to be
      // subscribed to payment_intent.succeeded (Dashboard > Developers > Webhooks).
      case "payment_intent.succeeded": {
        const pi = event.data.object as Stripe.PaymentIntent;
        if (pi.metadata?.auto_topup !== "true") break;
        const userId = pi.metadata?.supabase_user_id;
        const packKey = pi.metadata?.credit_pack ?? "";
        const pack = Object.hasOwn(CREDIT_PACKS, packKey) ? CREDIT_PACKS[packKey] : undefined;
        if (!userId || !pack || pi.amount_received !== pack.cents) {
          console.error("auto-topup PaymentIntent cannot be credited (manual review needed)", {
            payment_intent: pi.id, has_user: !!userId, pack: packKey, amount_received: pi.amount_received,
          });
          break;
        }
        await grantCredits({
          userId, credits: pack.credits, stripeId: pi.id,
          metadata: { credit_pack: packKey, amount_total: pack.cents, auto_topup: true },
        });
        break;
      }

      case "checkout.session.async_payment_failed": {
        const s = event.data.object as Stripe.Checkout.Session;
        // Nothing to undo — no credits were granted while it was pending.
        console.error("async payment failed, no credits granted", { session: s.id });
        break;
      }

      case "checkout.session.completed": {
        const s = event.data.object as Stripe.Checkout.Session;
        const userId = s.metadata?.supabase_user_id;

        // One-time credit-pack purchase
        if (s.mode === "payment" && s.metadata?.credit_pack) {
          const settled = s.payment_status === "paid" || s.payment_status === "no_payment_required";
          if (settled) await grantPackCredits(s);
          else console.log("credit pack payment pending, awaiting async result", {
            session: s.id, payment_status: s.payment_status,
          });
          break;
        }

        // Auto-topup card setup (setup-auto-topup/index.ts) — save the
        // confirmed payment method as the customer's default and flip
        // auto_topup_enabled on. Nothing is charged here.
        if (s.mode === "setup" && userId) {
          const setupIntentId = s.setup_intent as string | null;
          if (!setupIntentId) { console.error("setup session missing setup_intent", { session: s.id }); break; }
          const si = await stripe.setupIntents.retrieve(setupIntentId);
          const pmId = si.payment_method as string | null;
          if (!pmId || !s.customer) { console.error("setup session missing payment_method/customer", { session: s.id }); break; }

          await stripe.customers.update(s.customer as string, {
            invoice_settings: { default_payment_method: pmId },
          });

          const { error: autoErr } = await supabase.from("profiles").update({
            stripe_payment_method_id: pmId,
            auto_topup_enabled: true,
            auto_topup_pack: s.metadata?.auto_topup_pack ?? null,
          }).eq("id", userId);
          throwIfTransient("auto-topup profile update", autoErr);
          break;
        }

        // Subscription checkout
        const plan = s.metadata?.plan || "personal";
        if (userId && s.customer) {
          const { error: profErr } = await supabase.from("profiles")
            .update({ stripe_customer_id: s.customer as string }).eq("id", userId);
          throwIfTransient("profiles stripe_customer_id update", profErr);

          const { error: subErr } = await supabase.from("subscriptions").upsert({
            user_id: userId,
            stripe_subscription_id: s.subscription as string,
            plan,
            status: "active",
            updated_at: new Date().toISOString(),
          }, { onConflict: "user_id" });
          throwIfTransient("subscriptions upsert", subErr);
        }
        break;
      }

      case "customer.subscription.updated":
      case "customer.subscription.created": {
        const sub = event.data.object as Stripe.Subscription;
        const { data: profile, error: lookupErr } = await supabase.from("profiles")
          .select("id").eq("stripe_customer_id", sub.customer as string).single();
        // PGRST116 here is usually the out-of-order race (subscription
        // event before checkout.session.completed stamps
        // stripe_customer_id): throw so Stripe re-delivers and it heals,
        // instead of log+200 losing the sync until the next event.
        if (lookupErr) throw new Error(`profile lookup failed for subscription ${sub.id}: ${lookupErr.message}`);
        if (profile) {
          // Map Stripe statuses to our DB constraint values
          const statusMap: Record<string, string> = {
            trialing: "trialing",
            active: "active",
            past_due: "past_due",
            canceled: "canceled",
            cancelled: "canceled",  // Stripe sends both spellings
            incomplete_expired: "expired",
            unpaid: "past_due",
            // Fail closed (2026-12-29): incomplete = first payment not
            // completed, paused = billing paused; neither is active
            // access. DB constraint has no incomplete/paused value.
            incomplete: "past_due",
            paused: "past_due",
          };
          if (!Object.hasOwn(statusMap, sub.status)) {
            console.error("unknown Stripe subscription status, failing closed to past_due", {
              subscription: sub.id, status: sub.status,
            });
          }
          const dbStatus = statusMap[sub.status] ?? "past_due";
          const { data: updRows, error: updErr } = await supabase.from("subscriptions").update({
            stripe_subscription_id: sub.id,
            stripe_price_id: sub.items?.data?.[0]?.price?.id ?? null,
            status: dbStatus,
            current_period_end: new Date(sub.current_period_end * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          }).eq("user_id", profile.id).select("user_id");
          throwIfTransient("subscriptions update", updErr);
          // 0 rows = checkout upsert has not landed yet (out-of-order
          // delivery); supabase-js reports no error. Throw to retry
          // rather than silently dropping the status sync; do not
          // upsert here, the plan is only known at checkout.
          if (!updRows?.length) {
            throw new Error(`subscriptions row missing for user ${profile.id} (subscription ${sub.id}); retrying`);
          }
        }
        break;
      }

      // Refund/rollback: revoke pack credits proportionally, idempotently.
      // Requires the endpoint subscribed to charge.refunded in Stripe
      // Dashboard, and migration 20261228000001 (reason='refund' + unique
      // index) applied BEFORE deploying this handler.
      case "charge.refunded": {
        await revokeCreditsForRefund(event.data.object as Stripe.Charge);
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const { data: delRows, error: delErr } = await supabase.from("subscriptions").update({
          status: "canceled",  // one 'l' — matches DB check constraint
          updated_at: new Date().toISOString(),
        }).eq("stripe_subscription_id", sub.id).select("user_id");
        throwIfTransient("subscriptions cancel update", delErr);
        // 0 rows: no local row ever granted access for this subscription,
        // so there is nothing to cancel; log only, do not retry forever.
        if (!delErr && !delRows?.length) {
          console.log("subscription.deleted matched no local row; nothing to cancel", { subscription: sub.id });
        }
        break;
      }
    }
  } catch (err) {
    // 500 so Stripe re-delivers (exponential backoff, up to ~3 days). Permanent,
    // known-unrecoverable cases are handled inside the handlers and return 200
    // (see grantCredits) -- only unexpected/transient failures reach here.
    console.error("webhook handler error (returning 500 so Stripe retries)", (err as Error).message);
    return new Response("Webhook processing failed", { status: 500 });
  }

  return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
});
