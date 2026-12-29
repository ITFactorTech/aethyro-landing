// Due-routine scan bounds for run-routines (2026-12-29).
//
// The scheduled scan previously selected "*" with no order and no limit:
// PostgREST max-rows would silently truncate in unspecified order
// (arbitrary due routines starving tick after tick), and an unbounded
// serial LLM loop can outlive the function wall clock — costly because
// the claim advances next_run_at BEFORE the run, so claimed-but-unreached
// routines miss their slot. Bounding each tick to the oldest-due page
// keeps serial work finite; the remainder stays due and, oldest-first,
// is picked up next tick (15-minute cron) with no starvation.

// 20 serial routine runs per 15-minute tick is already generous (each
// run is an LLM completion, possibly with web_search rounds); the cap
// exists to bound worst-case wall clock, not to throttle normal load.
export const ROUTINE_SCAN_LIMIT = 20;

// Only the columns the executor actually reads. Dropping "*" also drops
// last_result (potentially large) and fork metadata from every scan row.
export const ROUTINE_SCAN_COLUMNS =
  "id,user_id,name,prompt,schedule,model,next_run_at,email_on_result,next_routine_id";
