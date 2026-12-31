// Tests — Arena Living World draft.
// Prereg: docs/arena-living-world-prereg-2026-12-30.md
// Positive: world folded from real registry records + catalog validates,
// renders noindex holographic HTML with zoom-ins, deterministic.
// Negative: every fake-life / laundering / fidelity mutation must be
// rejected (fail closed), rehashed so rejection comes from the rule.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const registryLib = require(join(root, 'app/arena-skill-registry.js'));
const catalogLib = require(join(root, 'app/arena-connectors-catalog.js'));
const W = require(join(root, 'app/arena-living-world.js'));
const reg = JSON.parse(readFileSync(join(root, 'app/arena-skill-registry.json'), 'utf8'));
const recordsByPath = {};
for (const e of reg.entries) {
  recordsByPath[e.record.path] =
    JSON.parse(readFileSync(join(root, e.record.path), 'utf8'));
}
const sources = { reg, recordsByPath, catalog: catalogLib.CATALOG };

let pass = 0, fail = 0;
function t(name, cond, extra = '') {
  if (cond) { pass++; } else { fail++; console.log(`FAIL ${name} ${extra}`); }
}
const clone = (x) => JSON.parse(JSON.stringify(x));
function rehash(w) { w.world_hash = W.worldHash(w); return w; }
const base = W.projectWorld(reg, recordsByPath, catalogLib.CATALOG);
function rejected(name, mutate, codePart) {
  const w = rehash(mutate(clone(base)));
  const r = W.validateWorld(w, sources);
  t(name, !r.valid && r.problems.some((p) => p.includes(codePart)),
    JSON.stringify(r.problems));
}

// --- positive: sources + projection ---
t('registry valid', registryLib.validateRegistry(reg).valid);
t('catalog valid 39', catalogLib.validateCatalog().ok &&
  catalogLib.validateCatalog().count === 39);
const check = W.validateWorld(base, sources);
t('world validates vs all sources', check.valid, JSON.stringify(check.problems));
t('53 buildings 46 pilot + 7 promotion', base.summary.buildings === 53 &&
  base.summary.by_tier.pilot === 46 && base.summary.by_tier.promotion === 7);
t('kinds 41/5/7', base.summary.by_kind.cap === 41 &&
  base.summary.by_kind.compose === 5 && base.summary.by_kind.promo === 7);
t('212 ledger events, 53 per type', base.summary.ledger_events === 212 &&
  Object.values(base.live_state.event_types).every((n) => n === 53) &&
  Object.keys(base.live_state.event_types).length === 4);
t('districts cap/compose/promo events 164/20/28',
  base.districts.map((d) => d.counts.ledger_events).join('/') === '164/20/28');
t('39 docks, 7 categories', base.summary.docks === 39 &&
  base.summary.dock_categories === 7);
t('no feed/simulated/queue', base.live_state.feed === 'none' &&
  base.live_state.simulated === false && base.live_state.queue === 'not_wired');
t('flags closed', base.public_claim === false && base.live_write === false &&
  base.promotion === 'none');
t('source pinned', base.source.registry_hash === reg.registry_hash &&
  base.source.catalog_count === 39);
t('every building folded: recorded, acquisition, pending, none, 4 events',
  base.buildings.every((b) => b.state.recorded === true &&
    b.state.capability_outcome === 'acquisition' &&
    b.state.baseline_determination === 'baseline_lacked' &&
    b.state.candidate_determination === 'candidate_acquired' &&
    b.state.retention_status === 'pending' &&
    b.state.promotion_state === 'none' && b.state.events_applied === 4 &&
    b.events.length === 4));
t('every dock not_connected, not live, per-user',
  base.docks.every((d) => d.status === 'not_connected' && d.live === false &&
    d.per_user === true));
t('visual formula spot checks', (() => {
  const full = base.buildings.find((b) => b.candidate.counts.correct_pass === 400);
  const part = base.buildings.find((b) => b.candidate.counts.correct_pass === 394);
  return full.visual.height_units === 10 && full.visual.lit_windows === 12 &&
    full.visual.beacon === true &&
    part.visual.height_units === 1 + Math.round(9 * 394 / 400) &&
    part.visual.lit_windows === Math.round(12 * 394 / 400);
})());
t('promo1-promo6+ultimate are the orange towers', (() => {
  const p = base.buildings.filter((b) => b.visual.colour_class === 'promotion');
  return p.length === 7 && p.every((b) => b.district_id === 'promo') &&
    p.some((b) => b.capability_id === 'arena.promo_ultimate.elites_real_schema');
})());
t('excluded carried, not buildings', base.excluded.length === reg.excluded.length &&
  !base.buildings.some((b) => /capture-audit|custody-rehearsal/.test(b.capability_id)));
t('deterministic projection',
  W.canonical(W.projectWorld(reg, recordsByPath, catalogLib.CATALOG)) ===
  W.canonical(base));
t('tampered record chain refuses projection', (() => {
  const bad = clone(recordsByPath);
  const k = reg.entries[0].record.path;
  bad[k].events[1].payload.correct_pass = 999;
  try { W.projectWorld(reg, bad, catalogLib.CATALOG); return false; }
  catch (e) { return /ledger_fold_failed/.test(e.message); }
})());
t('missing record refuses projection', (() => {
  try { W.projectWorld(reg, {}, catalogLib.CATALOG); return false; }
  catch (e) { return /record_missing_fail_closed/.test(e.message); }
})());

// --- positive: rendered page ---
const html = W.renderWorldHtml(base);
t('html noindex', html.includes('name="robots" content="noindex, nofollow"'));
t('html holographic palette exact', ['#05070d', '#ff4d00', '#00d4ff',
  '#e8f4ff', '#8fb8cc'].every((c) => html.includes(c)));
t('html no external refs', !/(src|href)\s*=\s*"https?:/i.test(html));
t('html no network/storage APIs', !/fetch\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage/.test(html));
t('html no sign-in links', !/href="[^"]*(oauth|authorize|login)/i.test(html));
t('html shows every building', base.buildings.every((b) => html.includes(b.capability_id)));
t('html shows every dock', base.docks.every((d) => html.includes(d.name)));
t('html zoom hooks', html.includes('data-zoom="overview"') &&
  html.includes('data-zoom-district=') && html.includes('data-building=') &&
  html.includes('data-dock=') && html.includes('#/district/') &&
  html.includes('#/building/') && html.includes('#/dock/') &&
  html.includes('Escape') && html.includes('aria-live="polite"'));
t('html honest no-feed banner', html.includes('no fake life') &&
  html.includes('feed <b>none</b>') && html.includes('docks connected <b>0/39</b>') &&
  html.includes('presentation only'));
t('html tier labels', html.includes('PILOT TIER') && html.includes('PROMOTION TIER'));
t('html reduced motion', html.includes('prefers-reduced-motion'));
t('html noscript static list', html.includes('<noscript>') &&
  html.includes('All buildings (static list)'));
t('html deterministic', W.renderWorldHtml(base) === html);
const committedJson = readFileSync(join(root, 'app/arena-living-world.json'), 'utf8');
const committedHtml = readFileSync(join(root, 'app/arena-living-world.html'), 'utf8');
t('committed json matches projection', committedJson === JSON.stringify(base, null, 1) + '\n');
t('committed html matches render', committedHtml === html);

// --- negative: fake life ---
rejected('invented agents rejected', (w) => { w.agents = [{ id: 'nova' }]; return w; }, 'world_key_not_allowlisted:agents');
rejected('activity feed rejected', (w) => { w.feed_events = [{ type: 'worked' }]; return w; }, 'world_key_not_allowlisted:feed_events');
rejected('live feed flip rejected', (w) => { w.live_state.feed = 'live'; return w; }, 'feed_not_none_fake_live');
rejected('simulated flip rejected', (w) => { w.live_state.simulated = true; return w; }, 'simulated_not_false');
rejected('wired queue rejected', (w) => { w.live_state.queue = 'open'; return w; }, 'queue_not_not_wired');
rejected('building working status rejected', (w) => { w.buildings[0].status = 'working'; return w; }, 'building_key_not_allowlisted:status');
rejected('building last_active rejected', (w) => { w.buildings[0].last_active = 'now'; return w; }, 'building_key_not_allowlisted:last_active');
rejected('building balance rejected', (w) => { w.buildings[0].balance = 100; return w; }, 'building_key_not_allowlisted:balance');
rejected('state mood rejected', (w) => { w.buildings[0].state.mood = 'happy'; return w; }, 'state_key_not_allowlisted:mood');
rejected('visual glow_level rejected', (w) => { w.buildings[0].visual.glow_level = 9; return w; }, 'visual_key_not_allowlisted:glow_level');
rejected('dock connected rejected', (w) => { w.docks[0].status = 'connected'; return w; }, 'dock_status_not_not_connected');
rejected('dock live rejected', (w) => { w.docks[0].live = true; return w; }, 'dock_live_not_false');
rejected('dock account rejected', (w) => { w.docks[0].account = 'terry'; return w; }, 'dock_key_not_allowlisted:account');
rejected('gated relabelled read rejected', (w) => {
  w.docks[0].read_actions.push(w.docks[0].gated_actions[0].action_id); return w;
}, 'action_both_read_and_gated');
rejected('gated scope injection rejected', (w) => {
  w.docks[0].gated_actions[0].scope = 'repo'; return w;
}, 'gated_action_keys_bad');

// --- negative: laundering / fidelity ---
rejected('pilot relabelled promotion rejected', (w) => { w.buildings[0].evidence_tier = 'promotion'; return w; }, 'field_mismatch:evidence_tier');
rejected('pilot label stripped rejected', (w) => { w.buildings[0].tier_label = 'VERIFIED'; return w; }, 'pilot_label_missing');
rejected('public flip rejected', (w) => { w.public_claim = true; return w; }, 'public_claim_not_false');
rejected('live_write flip rejected', (w) => { w.live_write = true; return w; }, 'live_write_not_false');
rejected('promotion flip rejected', (w) => { w.promotion = 'live'; return w; }, 'promotion_not_none');
rejected('folded promotion laundered rejected', (w) => {
  w.buildings[0].state.promotion_state = 'live'; return w;
}, 'state_promotion_mismatch');
rejected('retention passed claim rejected', (w) => {
  w.buildings[0].retention_status = 'retained_24h'; return w;
}, 'retention_not_pending');
rejected('off-formula height rejected', (w) => { w.buildings[0].visual.height_units = 10; w.buildings[0].candidate.counts.correct_pass = 0; return w; }, 'visual_off_formula');
rejected('beacon without acquisition rejected', (w) => {
  w.buildings[0].outcome = 'no_gain'; return w;
}, 'visual_off_formula');
rejected('dropped building rejected', (w) => { w.buildings.pop(); return w; }, 'building_count_not_registry_entries');
rejected('extra building rejected', (w) => {
  const b = clone(w.buildings[0]); b.capability_id = 'arena.fake.extra';
  w.buildings.push(b); return w;
}, 'building_not_in_registry');
rejected('duplicate building rejected', (w) => { w.buildings.push(clone(w.buildings[0])); return w; }, 'duplicate_building');
rejected('altered event hash rejected', (w) => {
  w.buildings[0].events[1].entry_hash = 'a'.repeat(64); return w;
}, 'events_not_record_events');
rejected('altered event summary rejected', (w) => {
  w.buildings[0].events[3].summary = 'extension'; return w;
}, 'events_not_record_events');
rejected('inflated summary rejected', (w) => { w.summary.ledger_events = 9999; return w; }, 'summary_ledger_events_mismatch');
rejected('inflated live-state rejected', (w) => { w.live_state.ledger_events = 9999; return w; }, 'live_state_event_count_mismatch');
rejected('source hash swap rejected', (w) => { w.source.registry_hash = 'b'.repeat(64); return w; }, 'source_registry_hash_mismatch');
rejected('excluded erased rejected', (w) => { w.excluded = []; return w; }, 'excluded_mismatch');
rejected('district counts inflated rejected', (w) => { w.districts[0].counts.total = 99; return w; }, 'districts_mismatch');
rejected('dock dropped rejected', (w) => { w.docks.pop(); return w; }, 'dock_count_not_catalog');
rejected('dock scope widened rejected', (w) => {
  w.docks[0].read_scopes.push('repo'); return w;
}, 'dock_not_manifest');
rejected('outcome swapped vs fold rejected', (w) => {
  w.buildings[0].outcome = 'extension'; return w;
}, 'state_outcome_mismatch');
t('raw unrehashed tamper rejected by hash', (() => {
  const w = clone(base); w.summary.docks = 40;
  const r = W.validateWorld(w, sources);
  return !r.valid && r.problems.includes('world_hash_mismatch');
})());
t('markup injection escaped in render', (() => {
  const w = clone(base);
  w.docks[0].name = '<script>alert(1)</' + 'script>';
  const h = W.renderWorldHtml(w);
  return !h.includes('<script>alert(1)') && h.includes('&lt;script&gt;alert(1)');
})());

console.log(`arena-living-world-test: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
