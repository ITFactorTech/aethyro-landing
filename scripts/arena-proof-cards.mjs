// Render Proof Cards for all pilot Capability Ledger records (local only).
// Prereg: prereg-2026-12-29-arena-proof-card-cap11-logarithms.md Arm A;
// rerender-all prereg-2026-12-29-arena-cap29-algorithms-complexity-proof-cards.md Arm B;
// rerender-46 prereg: docs/arena-proof-cards-rerender46-prereg-2026-12-30.md
// (Phase 5 arm: cap30-cap41 added, closing the 34-vs-46 registry lag).
// Emits app/arena-proof-cards.json (models) + app/arena-proof-cards.html
// (noindex, not linked from any public page). No public claim is made.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const pc = require('../app/arena-proof-card.js');
const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');

const cards = [];
for (let n = 1; n <= 41; n++) {
  const record = JSON.parse(fs.readFileSync(path.join(appDir, `arena-cap${n}-record.json`), 'utf8'));
  cards.push({ cap: n, model: pc.model(record), html: pc.renderHtml(record), text: pc.renderText(record) });
}
for (let n = 1; n <= 5; n++) {
  const file = n === 1 ? 'arena-compose-record.json' : `arena-compose${n}-record.json`;
  const record = JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
  cards.push({ cap: `compose${n}`, model: pc.model(record), html: pc.renderHtml(record), text: pc.renderText(record) });
}
// Excluded, listed not silently dropped: arena-capture-audit-record.json,
// arena-custody-rehearsal-record.json, arena-multidecider-record.json,
// arena-specificity-record.json, arena-ledger-audit-record.json,
// arena-ledger-checkpoint-record.json — not capability-acquisition ledger
// records, never rendered as capability claims. arena-promo1-record.json
// is promotion-tier with its own card (arena-promo1-proof-card.html);
// tiers never blend on this pilot page.
// Fail closed before writing: exactly the registry's 46 pilot entries,
// every card pilot/valid/claim-allowed, ids unique.
{
  const registry = JSON.parse(fs.readFileSync(
    path.join(appDir, 'arena-skill-registry.json'), 'utf8'));
  const pilotIds = registry.entries
    .filter(e => e.evidence_tier === 'pilot').map(e => e.capability_id);
  const ids = cards.map(c => c.model.capability_id);
  const problems = [];
  if (cards.length !== 46) problems.push('card_count=' + cards.length);
  if (pilotIds.length !== 46) problems.push('registry_pilot=' + pilotIds.length);
  if (new Set(ids).size !== ids.length) problems.push('duplicate_ids');
  for (const id of pilotIds) if (!ids.includes(id)) problems.push('missing:' + id);
  for (const id of ids) if (!pilotIds.includes(id)) problems.push('not_registry_pilot:' + id);
  for (const c of cards) {
    if (c.model.tier !== 'pilot') problems.push('tier:' + c.model.capability_id);
    if (!c.model.valid || !c.model.claim_allowed)
      problems.push('invalid:' + c.model.capability_id);
  }
  if (problems.length) throw new Error('proof-cards fail closed: ' + problems.join(', '));
}
const out = {
  generated: '2026-12-30T11:14:54-05:00',
  note: 'Local draft rendering of all 46 pilot-tier capability records (cap1-cap41 + compose1-compose5), matching the 46 pilot entries in arena-skill-registry.json. Excluded non-capability records: capture-audit, custody-rehearsal, multidecider, specificity, ledger-audit, ledger-checkpoint. Promo1 (promotion-tier) has its own separate card and is not rendered here. Not public, not promotion-tier, no capability claim beyond each record. Public Proof Card wording/launch requires Terry tap.',
  cards: cards.map(({ cap, model }) => ({ cap, model })),
};
const jsonOut = JSON.stringify(out, null, 1) + '\n';

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<meta name="robots" content="noindex, nofollow"/>
<title>Aethyro Arena — Proof Cards (local pilot draft)</title>
<style>
  body{font-family:system-ui,sans-serif;background:#0b0e14;color:#e6e6e6;margin:0;padding:2rem 1rem}
  .wrap{max-width:820px;margin:0 auto}
  .banner{border:1px solid #f59e0b;border-radius:12px;padding:1rem 1.25rem;margin-bottom:1.5rem;line-height:1.55}
  .proof-card{border:1px solid #2a3242;border-radius:16px;padding:1.25rem 1.5rem;margin:1rem 0;background:#11161f}
  .pc-tier{font-weight:800;letter-spacing:.04em;color:#fbbf24}
  .proof-card h2{margin:.35rem 0;font-family:ui-monospace,monospace;font-size:1.05rem}
  .pc-outcome{font-weight:700;margin-bottom:.75rem}
  .pc-row{display:flex;gap:1rem;padding:.3rem 0;border-top:1px solid #1e2635;line-height:1.5}
  .pc-k{flex:0 0 220px;color:#9aa7ba}
  .pc-v{word-break:break-word}
  .proof-card footer{margin-top:.75rem;color:#9aa7ba;font-size:.85rem;word-break:break-all}
  a{color:#7dd3fc}
  :focus-visible{outline:3px solid #7dd3fc;outline-offset:2px}
  @media (max-width:640px){.pc-row{flex-direction:column;gap:.15rem}.pc-k{flex:none}}
</style>
<link rel="stylesheet" href="./arena-polish.css"/>
</head>
<body>
<main class="wrap">
<h1>Arena Proof Cards — pilot tier (local draft)</h1>
<div class="banner"><strong>Local pilot draft — not public.</strong>
Every card below is a deterministic rendering of a pilot-tier Capability
Ledger record. Pilot tier means author-generated templates and solo
developer/set-generator overlap: not promotion-tier evidence and not a
public claim. Retention checkpoints at 24h/7d/30d are wall-clock pending.
Public Proof Card wording and launch require Terry's approval. <a href="./arena-index.html">All Arena draft surfaces</a>.</div>
${cards.map(c => c.html).join('\n')}
</main>
</body>
</html>
`;
if (process.argv.includes('--check')) {
  const okJson = fs.readFileSync(path.join(appDir, 'arena-proof-cards.json'), 'utf8') === jsonOut;
  const okHtml = fs.readFileSync(path.join(appDir, 'arena-proof-cards.html'), 'utf8') === page;
  console.log(`check json=${okJson} html=${okHtml} cards=${cards.length} pilot=46`);
  process.exit(okJson && okHtml ? 0 : 1);
}
fs.writeFileSync(path.join(appDir, 'arena-proof-cards.json'), jsonOut);
fs.writeFileSync(path.join(appDir, 'arena-proof-cards.html'), page);
console.log(JSON.stringify(cards.map(c => ({
  cap: c.cap, id: c.model.capability_id, tier: c.model.tier, outcome: c.model.outcome,
  valid: c.model.valid, disclosures: c.model.disclosures.map(d => d.kind),
  card_hash: c.model.card_hash.slice(0, 12),
})), null, 1));
