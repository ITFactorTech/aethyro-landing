// Arena draft surfaces index tests (local draft, live_write=false).
// Prereg: docs/arena-index-prereg-2026-12-30.md
import { createRequire } from 'module';
import { readFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const I = require(join(root, 'app/arena-index.js'));
const { readFacts, checkTargets, build } = await import('./arena-index.mjs');
import { checkNotPublic } from './arena-public-surface.mjs';

let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('FAIL', name)); };
const clone = (v) => JSON.parse(JSON.stringify(v));
const facts = readFacts();
const model = I.buildIndex(facts);
const problems = (m, f) => I.validateIndex(m, f).problems;

// --- real build is valid and honest ---
ok('real model valid', I.validateIndex(model, facts).valid);
ok('7 surfaces', model.entries.length === 7);
ok('ids in order', model.entries.map(e => e.id).join(',') ===
  'proof-cards,promo1-proof-card,checker,challenge-mode,agent-village,seasons,skill-registry');
ok('registry facts 51=46+5', facts.registry.total === 51 &&
  facts.registry.pilot === 46 && facts.registry.promotion === 5);
ok('proof cards complete at 46, no lag claimed',
  facts.proof_cards.count === 46 &&
  model.entries[0].tier_label.includes('all 46 pilot cards rendered') &&
  !model.entries[0].tier_label.includes('lags'));
{
  const lagFacts = clone(facts); lagFacts.proof_cards.count = 34;
  ok('lag wording returns if count drops (label follows facts)',
    I.expectedText('proof-cards', lagFacts).tier_label.includes('lags the registry'));
}
ok('pilot label never says promotion tier claim',
  model.entries[0].tier_label.startsWith('PILOT TIER ONLY'));
ok('promo1 separate promotion entry',
  model.entries[1].tier_label.startsWith('PROMOTION TIER') &&
  model.entries[1].href !== model.entries[0].href);
ok('checker no tier', model.entries[2].tier_label.startsWith('NO TIER'));
ok('challenge-mode no tier, no verdict',
  model.entries[3].tier_label.includes('no verdict'));
ok('seasons synthetic label', model.entries[5].tier_label.startsWith('SYNTHETIC'));
ok('all flags draft-safe', model.public_claim === false &&
  model.live_write === false && model.promotion === 'none' &&
  model.entries.every(e => e.public_claim === false &&
    e.live_write === false && e.promotion === 'none'));
ok('all hrefs relative', model.entries.every(e => /^\.\//.test(e.href)));
ok('deterministic build', I.buildIndex(facts).index_hash === model.index_hash);
ok('builder build matches', build().model.index_hash === model.index_hash);

// --- rendered page ---
const html = I.renderIndexHtml(model);
ok('html noindex', /<meta name="robots" content="noindex, nofollow"\/>/.test(html));
ok('html no external refs', !/https?:\/\//.test(html) && !/<script/.test(html));
ok('html links every surface', model.entries.every(e =>
  html.includes('href="' + e.href + '"')));
ok('html shows every tier label', model.entries.every(e =>
  html.includes(e.tier_label.replace(/&/g, '&amp;'))));
ok('html deterministic', I.renderIndexHtml(model) === html);
ok('emitted html byte-identical',
  readFileSync(join(root, 'app/arena-index.html'), 'utf8') === html);
ok('emitted json byte-identical',
  readFileSync(join(root, 'app/arena-index.json'), 'utf8') ===
  JSON.stringify(model, null, 1) + '\n');

// --- targets on disk: exist, noindex, backlinks where committed ---
ok('targets clean', checkTargets(model).length === 0);
for (const f of ['arena.html', 'arena-proof-cards.html',
                 'arena-agent-village.html', 'arena-seasons.html']) {
  ok('backlink ' + f,
    readFileSync(join(root, 'app', f), 'utf8').includes('href="./arena-index.html"'));
}
ok('proof-cards generator carries backlink (rerender-safe)',
  readFileSync(join(root, 'scripts/arena-proof-cards.mjs'), 'utf8')
    .includes('href="./arena-index.html"'));
ok('village renderer carries backlink (rerender-safe)',
  readFileSync(join(root, 'app/arena-agent-village.js'), 'utf8')
    .includes('href="./arena-index.html"'));

// --- not public: absent from sitemap, no root page links to it ---
// (phase8: helper; bundle mode SKIPs loudly, repo mode fail-closed)
checkNotPublic({ root, ok, sitemapNeedle: 'arena',
                 pageNeedle: 'arena-index', label: 'arena index' });

// --- negative controls: tier laundering and label tamper ---
{
  const m = clone(model);
  m.entries[0].tier_label = m.entries[1].tier_label; // pilot wears promotion
  ok('label swap rejected', problems(m).some(p => p.startsWith('tier_label_altered')));
  const m2 = clone(model);
  m2.entries[0].tier_label = 'PILOT TIER ONLY — all 47 pilot cards rendered; ' +
    'the registry holds 46 pilot entries';
  ok('over-count completeness lie rejected', problems(m2).length > 0);
  const m2b = clone(model);
  m2b.entries[0].tier_label = 'PILOT TIER ONLY — 34 cards rendered; ' +
    'the registry holds 46 pilot entries, so this page lags the registry ' +
    'and a missing card is not a result';
  ok('stale lag label rejected', problems(m2b).length > 0);
  const m3 = clone(model);
  m3.entries[5].tier_label = 'LIVE SEASON — real participants';
  ok('synthetic softening rejected', problems(m3).length > 0);
  const m4 = clone(model);
  m4.ceiling = 'Public launch ready.';
  ok('ceiling tamper rejected', problems(m4).includes('ceiling_altered'));
  const m5 = clone(model);
  m5.entries[1].ceiling = 'Promotion approved.';
  ok('entry ceiling tamper rejected', problems(m5).length > 0);
}

// --- negative controls: authority, structure, hrefs ---
for (const [name, mutate] of [
  ['public_claim flip', m => { m.public_claim = true; }],
  ['live_write flip', m => { m.live_write = true; }],
  ['promotion flip', m => { m.promotion = 'approved'; }],
  ['entry promotion flip', m => { m.entries[1].promotion = 'live'; }],
  ['extra key', m => { m.analytics = {}; }],
  ['entry extra key', m => { m.entries[0].likes = 5; }],
  ['missing surface', m => { m.entries.splice(4, 1); }],
  ['duplicate surface', m => { m.entries[4] = clone(m.entries[3]); }],
  ['unknown surface', m => { m.entries[4].id = 'casino'; }],
  ['external href', m => { m.entries[0].href = 'https://example.com/x'; }],
  ['href retarget', m => { m.entries[0].href = './arena-seasons.html'; }],
  ['hash tamper', m => { m.index_hash = '0'.repeat(64); }],
]) {
  const m = clone(model); mutate(m);
  ok('rejected: ' + name, !I.validateIndex(m, facts).valid);
}

// --- negative controls: facts drift vs source ---
{
  const drifted = clone(facts); drifted.registry.pilot = 45;
  drifted.registry.total = 46;
  ok('count drift vs source rejected',
    problems(model, drifted).includes('facts_drift_from_source'));
  const m = clone(model); m.facts.proof_cards.count = 99;
  ok('impossible card count rejected',
    problems(m).includes('proof_card_count_impossible'));
  const m2 = clone(model); m2.facts.village.agents = 3;
  ok('invented village agents rejected',
    problems(m2).includes('village_activity_invented'));
  const m3 = clone(model); m3.facts.seasons.synthetic = false;
  ok('non-synthetic seasons rejected',
    problems(m3).includes('seasons_not_synthetic'));
  const m4 = clone(model); m4.facts.promo1.tier = 'pilot';
  ok('promo1 tier demotion rejected',
    problems(m4).includes('promo1_tier_not_promotion'));
  const m5 = clone(model); m5.facts.registry.pilot = 47; // 47+1 != 47
  ok('inconsistent registry counts rejected',
    problems(m5).includes('registry_counts_inconsistent'));
}

// --- negative controls: target checks (simulated fs) ---
{
  const noindex = '<meta name="robots" content="noindex, nofollow"/>';
  const read = (href) => href.endsWith('.html') ? noindex : '{}';
  ok('simulated clean targets', checkTargets(model, read).length === 0);
  ok('missing target rejected', checkTargets(model,
    (h) => h.includes('seasons') ? null : read(h))
    .includes('missing_target:seasons'));
  ok('noindex removal rejected', checkTargets(model,
    (h) => h.includes('village') ? '<html></html>' : read(h))
    .includes('target_not_noindex:agent-village'));
}

console.log(`arena-index: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
