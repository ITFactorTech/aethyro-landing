// Arena Proof Cards rerender-46 tests (local draft, live_write=false).
// Prereg: docs/arena-proof-cards-rerender46-prereg-2026-12-30.md
import { createRequire } from 'module';
import { readFileSync } from 'fs';
import { execFileSync } from 'child_process';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pc = require(join(root, 'app/arena-proof-card.js'));
import { checkNotPublic } from './arena-public-surface.mjs';
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('FAIL', name)); };

const out = readJson('app/arena-proof-cards.json');
const registry = readJson('app/arena-skill-registry.json');
const html = readFileSync(join(root, 'app/arena-proof-cards.html'), 'utf8');
const cards = out.cards;
const ids = cards.map(c => c.model.capability_id);
const pilotIds = registry.entries
  .filter(e => e.evidence_tier === 'pilot').map(e => e.capability_id);

// --- completeness vs registry: lag closed, exactly ---
ok('46 cards', cards.length === 46);
ok('registry pilot is 46', pilotIds.length === 46 &&
  registry.summary.by_tier.pilot === 46);
ok('id set equals registry pilot set',
  ids.length === pilotIds.length && pilotIds.every(id => ids.includes(id)));
ok('ids unique', new Set(ids).size === ids.length);
ok('cap30-cap41 now rendered',
  [30,31,32,33,34,35,36,37,38,39,40,41].every(n =>
    cards.some(c => c.cap === n)));
ok('order cap1..cap41 then compose1..compose5',
  cards.slice(0, 41).every((c, i) => c.cap === i + 1) &&
  cards.slice(41).every((c, i) => c.cap === 'compose' + (i + 1)));
ok('promo1 absent (promotion tier, separate card)',
  !ids.some(id => id.includes('promo1')) && !html.includes('arena.promo1'));
ok('note states 46 and exclusions',
  out.note.includes('all 46 pilot-tier') &&
  out.note.includes('ledger-checkpoint') && out.note.includes('Promo1'));

// --- every card pilot, valid, honest ceiling ---
ok('all pilot tier', cards.every(c => c.model.tier === 'pilot'));
ok('all valid + claim allowed',
  cards.every(c => c.model.valid && c.model.claim_allowed &&
    c.model.problems.length === 0));
ok('all pilot tier label', cards.every(c =>
  c.model.tier_label === 'PILOT TIER — not promotion-tier, not a public claim'));
ok('all promotion none + live_write false',
  cards.every(c => c.model.promotion_state === 'none' &&
    c.model.live_write === false));
ok('all retention pending (not faked)',
  cards.every(c => c.model.retention_status === 'pending'));
ok('all ledger chain ok', cards.every(c => c.model.ledger.chain_ok));
ok('card hashes sha256-shaped + unique',
  cards.every(c => /^[0-9a-f]{64}$/.test(c.model.card_hash)) &&
  new Set(cards.map(c => c.model.card_hash)).size === 46);

// --- stored models re-derive exactly from source records ---
for (const c of cards) {
  const file = typeof c.cap === 'number'
    ? `app/arena-cap${c.cap}-record.json`
    : c.cap === 'compose1' ? 'app/arena-compose-record.json'
    : `app/arena-${c.cap}-record.json`;
  const record = readJson(file);
  ok('rederive ' + c.model.capability_id,
    JSON.stringify(pc.model(record)) === JSON.stringify(c.model));
  ok('html renders ' + c.model.capability_id,
    html.includes(pc.renderHtml(record)));
}

// --- disclosures rendered, not hidden ---
{
  const cap38 = cards.find(c => c.cap === 38);
  ok('cap38 iteration1 disclosure present',
    cap38.model.disclosures.some(d => d.kind === 'iteration1_fail') &&
    html.includes('Disclosure: iteration1_fail'));
  const disclosed = cards.filter(c => c.model.disclosures.length);
  ok('disclosed cards exist and render',
    disclosed.length >= 5 && disclosed.every(c =>
      c.model.disclosures.every(d => html.includes('Disclosure: ' + d.kind))));
}

// --- page shape: noindex, banner, backlink, 46 articles, no scripts ---
ok('html 46 card articles',
  (html.match(/<article class="proof-card"/g) || []).length === 46);
ok('html noindex', /<meta name="robots" content="noindex, nofollow"\/>/.test(html));
ok('html pilot banner', html.includes('Local pilot draft — not public') &&
  html.includes('not promotion-tier evidence'));
ok('html backlink to index', html.includes('href="./arena-index.html"'));
ok('html no scripts/external refs',
  !/<script/.test(html) && !/https?:\/\//.test(html));

// --- deterministic rerender + generator fail-closed guard present ---
{
  let checkOut = '', checkOk = true;
  try {
    checkOut = execFileSync(process.execPath,
      [join(root, 'scripts/arena-proof-cards.mjs'), '--check'],
      { encoding: 'utf8' });
  } catch (e) { checkOk = false; checkOut = String(e.stdout || e); }
  ok('generator --check byte-identical', checkOk &&
    checkOut.includes('check json=true html=true cards=46'));
  const gen = readFileSync(join(root, 'scripts/arena-proof-cards.mjs'), 'utf8');
  ok('generator asserts registry pilot set before writing',
    gen.includes('proof-cards fail closed') &&
    gen.indexOf('proof-cards fail closed') < gen.indexOf('writeFileSync'));
}

// --- not public ---
// (phase8: helper; bundle mode SKIPs loudly, repo mode fail-closed)
checkNotPublic({ root, ok, sitemapNeedle: 'arena-proof-cards',
                 pageNeedle: 'arena-proof-cards', label: 'proof cards' });

console.log(`arena-proof-cards: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
