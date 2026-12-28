// chargeCredits (2026-12-28 draft): one usage charge that cannot fail
// silently and cannot double-charge on retry. Each logical charge gets a
// charge_id stamped into metadata; migration 20261228000002 adds a partial
// unique index on it, so a retry after a lost response hits 23505, which
// here means "already charged" (success), not an error. Transient insert
// failures retry up to 3 attempts; final failure logs one structured
// BILLING_LEDGER_FAILED line (charge_id/cost/reason) for reconciliation.
// The completion is still delivered on final failure: provider cost is
// already sunk, and withholding a paid-for reply punishes the user for a
// billing-DB outage -- but it is now loud and reconcilable, never silent.
// Deploy order: migration BEFORE functions using this helper.
export interface ChargeRow {
  user_id: string;
  delta: number;
  reason: string;
  team_id?: string | null;
  metadata?: Record<string, unknown>;
  // Deterministic id for a logical charge that may be re-attempted by a
  // LATER request (not just this call's insert retries): re-attempts hit
  // the charge_id unique index and report alreadyCharged instead of
  // double-granting/charging. Omit for one-shot charges (random UUID).
  charge_id?: string;
}
export interface ChargeResult {
  ok: boolean;
  attempts: number;
  charge_id: string;
  alreadyCharged?: boolean;
}
type InsertFn = (row: ChargeRow & { metadata: Record<string, unknown> }) =>
  Promise<{ error: { code?: string; message?: string } | null }>;

export async function chargeCredits(
  insert: InsertFn,
  row: ChargeRow,
  opts: { sleep?: (ms: number) => Promise<void>; newId?: () => string } = {},
): Promise<ChargeResult> {
  const charge_id = row.charge_id ?? (opts.newId ?? (() => crypto.randomUUID()))();
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const { charge_id: _omit, ...rest } = row;
  const full = { ...rest, metadata: { ...(row.metadata ?? {}), charge_id } };
  let lastErr: { code?: string; message?: string } | null = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const { error } = await insert(full);
    if (!error) return { ok: true, attempts: attempt, charge_id };
    if (error.code === "23505") return { ok: true, attempts: attempt, charge_id, alreadyCharged: true };
    lastErr = error;
    if (attempt < 3) await sleep(attempt * 150);
  }
  console.error("BILLING_LEDGER_FAILED", JSON.stringify({
    charge_id, user_id: row.user_id, delta: row.delta, reason: row.reason,
    code: lastErr?.code ?? null, message: lastErr?.message ?? null,
  }));
  return { ok: false, attempts: 3, charge_id };
}

// Convenience wrapper for the supabase-js admin client shape used by callers.
export function chargeCreditsWith(
  supaAdmin: { from: (t: string) => { insert: (r: unknown) => Promise<{ error: { code?: string; message?: string } | null }> } },
  row: ChargeRow,
): Promise<ChargeResult> {
  return chargeCredits((r) => supaAdmin.from("credit_ledger").insert(r), row);
}

// --- Reserve/settle (2026-12-28 draft) -------------------------------------
// Post-hoc charging lets parallel requests jointly overdraw: each passes
// balance>0, provider cost is sunk, charge lands after. Reserve holds the
// worst-case ceiling BEFORE the provider call (atomic RPC, per-pool lock);
// settle releases ceiling-actual (or charges the overage if the ceiling
// estimate was low). All rows idempotent via charge_id unique index.
export interface Reservation {
  ok: boolean;
  insufficient?: boolean;
  balance?: number;
  charge_id: string;
  amount: number;
}
type RpcFn = (fn: string, args: Record<string, unknown>) =>
  Promise<{ data: unknown; error: { code?: string; message?: string } | null }>;

export async function reserveCredits(
  rpc: RpcFn,
  row: { user_id: string; team_id?: string | null; amount: number;
         reason: string; metadata?: Record<string, unknown> },
  // allowPartial: hold min(amount, balance) instead of requiring
  // balance >= amount (chat, whose worst-case ceiling exceeds the free
  // grant). Reservation.amount then = the server-returned actual hold.
  opts: { newId?: () => string; allowPartial?: boolean } = {},
): Promise<Reservation> {
  const charge_id = (opts.newId ?? (() => crypto.randomUUID()))();
  const { data, error } = await rpc("reserve_credits", {
    p_user_id: row.user_id, p_team_id: row.team_id ?? null,
    p_amount: row.amount, p_reason: row.reason,
    p_charge_id: charge_id, p_metadata: row.metadata ?? {},
    p_allow_partial: opts.allowPartial === true,
  });
  if (error || !data || typeof data !== "object") {
    console.error("BILLING_RESERVE_FAILED", JSON.stringify({
      charge_id, user_id: row.user_id, amount: row.amount,
      code: error?.code ?? null, message: error?.message ?? "non-object result",
    }));
    return { ok: false, charge_id, amount: row.amount };
  }
  const d = data as { ok?: boolean; insufficient?: boolean; balance?: number; reserved?: number };
  return { ok: d.ok === true, insufficient: d.insufficient === true,
           balance: typeof d.balance === "number" ? d.balance : undefined,
           charge_id,
           amount: typeof d.reserved === "number" ? d.reserved : row.amount };
}

// Settle a reservation against actual cost. actual=0 releases in full
// (upstream error path). Returns the ledger result, or null when exact.
export async function settleReservation(
  insert: InsertFn,
  res: Reservation,
  row: { user_id: string; team_id?: string | null; reason: string;
         metadata?: Record<string, unknown> },
  actual: number,
): Promise<ChargeResult | null> {
  const diff = res.amount - actual;
  if (diff === 0) return null;
  return chargeCredits(insert, {
    user_id: row.user_id, team_id: row.team_id ?? null, reason: row.reason,
    delta: diff,
    metadata: { ...(row.metadata ?? {}),
                kind: diff > 0 ? "release" : "overage",
                reserve_charge_id: res.charge_id },
  }, { newId: () => res.charge_id + (diff > 0 ? ":release" : ":overage") });
}

type SupaLike = {
  from: (t: string) => { insert: (r: unknown) => Promise<{ error: { code?: string; message?: string } | null }> };
  rpc: RpcFn;
};
export function reserveCreditsWith(
  supaAdmin: SupaLike,
  row: Parameters<typeof reserveCredits>[1],
  opts: Parameters<typeof reserveCredits>[2] = {},
): Promise<Reservation> {
  return reserveCredits((fn, args) => supaAdmin.rpc(fn, args), row, opts);
}
export function settleReservationWith(
  supaAdmin: SupaLike,
  res: Reservation,
  row: Parameters<typeof settleReservation>[2],
  actual: number,
): Promise<ChargeResult | null> {
  return settleReservation((r) => supaAdmin.from("credit_ledger").insert(r), res, row, actual);
}
