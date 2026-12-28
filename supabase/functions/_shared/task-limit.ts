// task-limit (2026-12-28 draft): pre-spend bounds for the last unbounded
// paid inputs. run-agent-task's goal was any length (non-string crashed
// .trim) and is re-sent on up to 26 provider calls (planner + 6 steps x
// 4 tool rounds + synthesis); run-routines' prompt is inserted directly
// from the frontend with no cap, re-sent each tool round, and re-run
// every cron slot indefinitely. Both reserves are partial
// (min(ceiling, balance)), so a low-balance user could make real
// provider input cost far exceed settled credits. Caps are draft
// policy for review, enforced BEFORE credit reserve / provider spend.
// In-cap traffic unchanged: goal UI is a 3-row textarea; chain_context
// is a prior routine result (<=3000 output tokens, ~12k chars).
export const TASK_CAPS = {
  goal: 20_000,
  routinePrompt: 50_000,
  chainContext: 20_000,
} as const;

export type TaskVerdict =
  | { ok: true }
  | { ok: false; status: 400 | 413; error: string };

const bad = (error: string): TaskVerdict => ({ ok: false, status: 400, error });
const big = (error: string): TaskVerdict => ({ ok: false, status: 413, error });

export function validateGoal(goal: unknown): TaskVerdict {
  if (typeof goal !== "string" || !goal.trim()) return bad("goal required");
  if (goal.trim().length > TASK_CAPS.goal)
    return big(`goal exceeds ${TASK_CAPS.goal} characters`);
  return { ok: true };
}

export function validateRoutinePrompt(
  prompt: unknown,
  chainContext: unknown,
): TaskVerdict {
  if (typeof prompt !== "string" || !prompt.trim())
    return bad("routine prompt required");
  if (prompt.length > TASK_CAPS.routinePrompt)
    return big(`routine prompt exceeds ${TASK_CAPS.routinePrompt} characters`);
  if (chainContext !== null && chainContext !== undefined) {
    if (typeof chainContext !== "string")
      return bad("chain_context must be a string");
    if (chainContext.length > TASK_CAPS.chainContext)
      return big(`chain_context exceeds ${TASK_CAPS.chainContext} characters`);
  }
  return { ok: true };
}
