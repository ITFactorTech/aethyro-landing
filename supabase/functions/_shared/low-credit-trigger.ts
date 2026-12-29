// low-credit-trigger — parity trigger for spenders other than web chat
// (2026-12-28 draft). Only chat's finalize() invoked
// send-low-credit-email / auto-topup-charge, so api-chat, agent tasks,
// and routines could drain a balance through the warning window (or
// straight to <=0) with no warning and no auto-topup rescue, despite
// dashboard copy promising auto-topup "when your balance drops low".
// send-low-credit-email owns the 7-day cooldown via its atomic claim;
// the 1-day read here is only a cheap invoke gate, mirroring chat.
// Never mark warned_at here — that burns the cooldown on skip/failure.
export const LOW_CREDIT_THRESHOLD = 30; // chat/index.ts parity
export const LOW_CREDIT_INVOKE_GATE_MS = 86_400_000; // 1 day, chat parity

export type LowCreditTrigger = { depleted: boolean } | null;

export function lowCreditTriggerFor(balance: unknown): LowCreditTrigger {
  if (typeof balance !== "number" || !Number.isFinite(balance)) return null;
  if (balance <= 0) return { depleted: true };
  if (balance <= LOW_CREDIT_THRESHOLD) return { depleted: false };
  return null;
}

export function lowCreditGateOpen(
  lastWarnedAt: unknown,
  nowMs: number,
): boolean {
  if (typeof lastWarnedAt !== "string" || !lastWarnedAt) return true;
  const t = Date.parse(lastWarnedAt);
  if (!Number.isFinite(t)) return true;
  return t < nowMs - LOW_CREDIT_INVOKE_GATE_MS;
}

// Fire-and-forget semantics with awaited delivery: callers await this
// (isolate-freeze safety, same as chat), but every failure is swallowed
// so a warning/auto-topup problem can never fail a billed response.
// Above the threshold this is a pure no-op: zero added reads on the
// hot path. Auto-topup fires in both windows if the user enabled it —
// chat fires only at 1-30, but a single large spend jumping straight
// to <=0 is exactly when the rescue matters; auto-topup-charge keeps
// its own guards (opt-in, saved payment method, monthly cap
// fail-closed, 1h atomic attempt claim).
export async function maybeTriggerLowCredit(
  supaAdmin: any,
  serviceRoleKey: string,
  userId: string,
  balance: unknown,
): Promise<void> {
  const trigger = lowCreditTriggerFor(balance);
  if (!trigger || !userId) return;
  try {
    const { data: prof } = await supaAdmin.from("profiles")
      .select("low_credit_warned_at, credits_depleted_warned_at, auto_topup_enabled")
      .eq("id", userId).single();
    const lastWarned = trigger.depleted
      ? prof?.credits_depleted_warned_at
      : prof?.low_credit_warned_at;
    if (lowCreditGateOpen(lastWarned, Date.now())) {
      await supaAdmin.functions.invoke("send-low-credit-email", {
        headers: { "X-Internal-Key": serviceRoleKey },
        body: { user_id: userId, balance, depleted: trigger.depleted },
      });
    }
    if (prof?.auto_topup_enabled) {
      await supaAdmin.functions.invoke("auto-topup-charge", {
        headers: { "X-Internal-Key": serviceRoleKey },
        body: { user_id: userId },
      });
    }
  } catch (e) {
    console.error("low-credit trigger failed", (e as Error).message);
  }
}
