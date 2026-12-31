// Tests — Arena Agent Village draft. Prereg: docs/arena-agent-village-prereg-2026-12-30.md
// Positive: projection of the real registry validates, renders noindex static
// HTML with every plot, deterministic. Negative: every fake-activity /
// laundering / fidelity mutation must be rejected (fail closed).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const registryLib = require(join(root, 'app/arena-skill-registry.js'));
const V = require(join(root, 'app/arena-agent-village.js'));
const reg = JSON.parse(readFileSync(join(root, 'app/arena-skill-registry.json'), 'utf8'));

let pass = 0, fail = 0;
function t(name, cond, extra = '') {
  if (cond) { pass++; } else { fail++; console.log(`FAIL ${name} ${extra}`); }
}
const clone = (x) => JSON.parse(JSON.stringify(x));
// Rehash after mutation so rejection must come from the rule, not the hash.
function rehash(v) { v.village_hash = V.villageHash(v); return v; }
function rejected(name, mutate, codePart) {
  const v = rehash(mutate(clone(base)));
  const r = V.validateVillage(v, reg);
  t(name, !r.valid && r.problems.some((p) => p.includes(codePart)),
    JSON.stringify(r.problems));
}

// --- positive ---
t('registry valid', registryLib.validateRegistry(reg).valid);
const base = V.projectVillage(reg);
const check = V.validateVillage(base, reg);
t('village validates vs registry', check.valid, JSON.stringify(check.problems));
t('47 plots', base.summary.total === 47 && base.plots.length === 47);
t('46 pilot + 1 promotion', base.summary.by_tier.pilot === 46 && base.summary.by_tier.promotion === 1);
t('kinds 41/5/1', base.summary.by_kind.cap === 41 && base.summary.by_kind.compose === 5 && base.summary.by_kind.promo === 1);
t('no agents invented', Array.isArray(base.agents) && base.agents.length === 0);
t('no activity', base.activity.live === false && base.activity.simulated === false &&
  base.activity.queue === 'not_wired' && base.activity.activity_events.length === 0);
t('flags closed', base.public_claim === false && base.live_write === false && base.promotion === 'none');
t('source hash pinned', base.source.registry_hash === reg.registry_hash);
t('excluded carried, not plots', base.excluded.length === reg.excluded.length &&
  !base.plots.some((p) => /promo2|capture-audit|custody-rehearsal/.test(p.capability_id)));
t('deterministic projection', V.canonical(V.projectVillage(reg)) === V.canonical(base));
t('every plot field equals registry entry', base.plots.every((p) => {
  const e = reg.entries.find((x) => x.capability_id === p.capability_id);
  return e && V.PLOT_KEYS.every((k) => V.canonical(p[k]) === V.canonical(e[k]));
}));
const promo = base.plots.find((p) => p.evidence_tier === 'promotion');
t('promo1 is the promotion plot', promo && promo.capability_id === 'arena.promo1.two_step_percent' &&
  promo.retention_status === 'pending' && promo.promotion_state === 'none');

const html = V.renderVillageHtml(base);
t('html noindex', html.includes('name="robots" content="noindex, nofollow"'));
t('html no scripts', !/<script/i.test(html));
t('html no external refs', !/(src|href)\s*=\s*"https?:/i.test(html));
t('html shows every plot', base.plots.every((p) => html.includes(p.capability_id)));
t('html honest empty states', html.includes('none are invented') && html.includes('No live or simulated activity'));
t('html tier labels', html.includes('PILOT TIER') && html.includes('PROMOTION TIER'));
t('html deterministic', V.renderVillageHtml(base) === html);
const committedJson = readFileSync(join(root, 'app/arena-agent-village.json'), 'utf8');
const committedHtml = readFileSync(join(root, 'app/arena-agent-village.html'), 'utf8');
t('committed json matches projection', committedJson === JSON.stringify(base, null, 1) + '\n');
t('committed html matches render', committedHtml === html);

// --- negative controls: fake activity / invented life ---
rejected('invented agent rejected', (v) => { v.agents = [{ id: 'agent-1', name: 'Nova' }]; return v; }, 'agents_not_empty');
rejected('fake activity event rejected', (v) => { v.activity.activity_events = [{ type: 'worked', at: 'now' }]; return v; }, 'activity_events_not_empty');
rejected('live activity rejected', (v) => { v.activity.live = true; return v; }, 'activity_live_not_false');
rejected('simulated activity rejected', (v) => { v.activity.simulated = true; return v; }, 'activity_simulated_not_false');
rejected('wired queue claim rejected', (v) => { v.activity.queue = 'open'; return v; }, 'queue_not_not_wired');
rejected('plot status injection rejected', (v) => { v.plots[0].status = 'working'; return v; }, 'plot_key_not_allowlisted:status');
rejected('plot last_active rejected', (v) => { v.plots[0].last_active = '2026-12-30T11:00:00-05:00'; return v; }, 'plot_key_not_allowlisted:last_active');
rejected('plot balance rejected', (v) => { v.plots[0].balance = 100; return v; }, 'plot_key_not_allowlisted:balance');
rejected('village feed key rejected', (v) => { v.feed = ['Nova completed a quest!']; return v; }, 'village_key_not_allowlisted:feed');

// --- negative controls: tier laundering / flags ---
rejected('pilot relabelled promotion rejected', (v) => { v.plots[0].evidence_tier = 'promotion'; return v; }, 'field_mismatch:evidence_tier');
rejected('pilot label stripped rejected', (v) => { v.plots[0].tier_label = 'VERIFIED'; return v; }, 'pilot_label_missing');
rejected('public flip rejected', (v) => { v.public_claim = true; return v; }, 'public_claim_not_false');
rejected('live_write flip rejected', (v) => { v.live_write = true; return v; }, 'live_write_not_false');
rejected('promotion flip rejected', (v) => { v.promotion = 'promoted'; return v; }, 'promotion_not_none');
rejected('plot promotion_state rejected', (v) => { v.plots[0].promotion_state = 'promoted'; return v; }, 'promotion_state_not_none');
rejected('retention passed claim rejected', (v) => { v.plots[0].retention_status = 'passed'; return v; }, 'retention_not_pending');

// --- negative controls: fidelity vs registry ---
rejected('dropped plot rejected', (v) => { v.plots.pop(); v.summary.total--; v.summary.by_tier.pilot--; v.summary.by_kind.compose--; return v; }, 'plot_count_not_registry_entries');
rejected('extra invented plot rejected', (v) => { const p = clone(v.plots[0]); p.capability_id = 'arena.cap99.invented'; v.plots.push(p); v.summary.total++; v.summary.by_tier.pilot++; v.summary.by_kind.cap++; return v; }, 'plot_not_in_registry');
rejected('duplicate plot rejected', (v) => { v.plots[1] = clone(v.plots[0]); return v; }, 'duplicate_plot');
rejected('inflated counts rejected', (v) => { v.plots[0].candidate.counts.correct_pass = 999; return v; }, 'field_mismatch:candidate');
rejected('altered mechanism hash rejected', (v) => { v.plots[0].mechanism.sha256 = '0'.repeat(64); return v; }, 'field_mismatch:mechanism');
rejected('source hash swap rejected', (v) => { v.source.registry_hash = '0'.repeat(64); return v; }, 'source_registry_hash_mismatch');
rejected('excluded erased rejected', (v) => { v.excluded = []; return v; }, 'excluded_mismatch');
rejected('summary inflated rejected', (v) => { v.summary.by_tier.promotion = 47; return v; }, 'summary_by_tier_mismatch');
{ // hash tamper without rehash
  const v = clone(base); v.plots[0].outcome = 'no_gain';
  const r = V.validateVillage(v, reg);
  t('unrehashed tamper rejected', !r.valid && r.problems.some((p) => p.includes('village_hash_mismatch')));
}
{ // HTML escaping: hostile ceiling text cannot inject markup
  const v = clone(base); v.plots[0].ceiling = '<script>alert(1)</script> not promotion-tier';
  const h = V.renderVillageHtml(v);
  t('html escapes injected markup', !h.includes('<script>alert') && h.includes('&lt;script&gt;'));
}

console.log(`arena-agent-village tests: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
