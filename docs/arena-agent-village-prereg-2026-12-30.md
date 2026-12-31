# Prereg — Arena Agent Village draft (Phase 3 arm, local draft)

Frozen: 2026-12-30T11:11:19-05:00, before building. Branch: `draft/arena-v1`.
Scope: local draft only. No public claim, no merge, no deploy, no promotion,
no live write, no new capability scoring, no simulated activity. Design:
`aethyro-arena-agent-village-design-2026-12-29.md` (Village = coordination /
presentation layer over ledger evidence, nothing more).

## Question

Can a Village surface show only real verified work from the skill registry
(`app/arena-skill-registry.json`, 47 entries: 46 pilot + 1 promotion-tier
promo1, registry_hash frozen in the receipt) such that nothing on it is
invented — no fake agents, activity, queue, economy, or status — and any
injection of fake activity or tier laundering fails closed?

## Population (fixed before build)

Exactly the registry's 47 entries, one plot per entry, fields copied from
the entry. Excluded records (capture-audit, custody-rehearsal, ledger-audit,
multidecider, specificity, unscored promo2) are listed as excluded with the
registry's reasons and never rendered as work. No other population exists:
the registry contains no agent identities, so the Village invents none
(`agents: []`, stated on the page). No task queue is wired
(`queue: "not_wired"`), no activity feed exists (`activity_events: []`,
`live: false`, `simulated: false`) — empty is shown as empty.

## Rules fixed in advance

1. Source gate: builder first runs the registry's own `validateRegistry`;
   an invalid registry → builder refuses to emit (fail closed, no partial
   Village). Village carries `source.registry_hash`; mismatch with the
   registry it claims to project → invalid.
2. Projection fidelity: every plot field (capability_id, kind, tier,
   tier_label, outcome, retention_status, promotion_state, ceiling,
   threshold_ref, mechanism/record paths+hashes, baseline/candidate counts)
   must equal its registry entry exactly. Missing, extra, duplicated, or
   altered plots → invalid. Summary counts are derived, never asserted.
3. Anti-fake-activity allowlist: village and plot objects may contain only
   allowlisted keys. Any extra key (e.g. `last_active`, `status: "working"`,
   `mood`, `balance`, `chat`, timestamps of activity) → invalid. Non-empty
   `agents` or `activity_events`, `live`/`simulated` true, or a queue state
   other than `not_wired` → invalid in this draft's scope.
4. Tier honesty: pilot plots keep the PILOT label and not-promotion-tier
   ceiling; the single promotion plot keeps its custody label, retention
   pending, promotion none. `public_claim: false`, `live_write: false`,
   `promotion: "none"` at village level; anything else → invalid.
5. Rendered page (`app/arena-agent-village.html`) is static generated HTML:
   `noindex, nofollow`, no scripts, no external references, honest banner
   (local draft, pilot vs promotion counts, retention pending, no live
   activity, no agents invented), every plot showing real counts/hashes/
   receipt paths. All interpolated text HTML-escaped.
6. Deterministic: rebuilding from the same registry yields byte-identical
   JSON + HTML (`--check` verifies committed files). village_hash = sha256
   of canonical {source, summary, plots, excluded}.
7. Ceiling, stated on the page: this is a presentation projection of
   bounded-family records (46 pilot author-template + 1 promotion-tier
   custody, retention pending). It is not a society of agents, not
   autonomy, not general intelligence, and adds no claim any record lacks.

## Pass bar

Builder emits 47 plots (46 pilot + 1 promotion) from a valid registry;
test suite passes including negative controls (fake activity/agent/status
injection, tier laundering, dropped/extra/altered plot, excluded-as-work,
public/live flips — each mutated village must be rejected); `--check`
clean; HTML carries noindex and no script/external refs. Anything else is
reported as FAIL with receipts kept.
