// Render the Promo Ultimate promotion-tier Proof Card (local draft, noindex).
// Prereg: prereg-2026-12-31-arena-promo-ultimate-elites.md
// Source: app/arena-promo-ultimate-record.json only. Emits
// app/arena-promo-ultimate-proof-card.json + app/arena-promo-ultimate-proof-card.html
// (noindex/nofollow, not linked from any public page). No public claim,
// no promotion: public wording/launch and promotion are Terry taps.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const pc = require('../app/arena-proof-card.js');
const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');

const record = JSON.parse(fs.readFileSync(path.join(appDir, 'arena-promo-ultimate-record.json'), 'utf8'));
const model = pc.model(record);
if (!model.valid || !model.claim_allowed) {
  console.error('REFUSING to render claim card: ' + model.problems.join(', '));
  process.exit(1);
}
const html = pc.renderHtml(record);
const text = pc.renderText(record);

const out = {
  generated_from: 'app/arena-promo-ultimate-record.json@' + model.ledger.head_hash,
  note: 'Local draft rendering of the promotion-tier Promo Ultimate ledger record. ' +
    'Not public, promotion none, retention pending. Public Proof Card ' +
    'wording/launch and any promotion require Terry taps.',
  model,
  text,
};
fs.writeFileSync(path.join(appDir, 'arena-promo-ultimate-proof-card.json'), JSON.stringify(out, null, 1) + '\n');

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<meta name="robots" content="noindex, nofollow"/>
<title>Aethyro Arena — Promo Ultimate Proof Card (local promotion-tier draft)</title>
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
<h1>Arena Promo Ultimate Proof Card (local draft)</h1>
<div class="banner"><strong>Local draft — not public.</strong>
This card is a deterministic rendering of the promotion-tier Promo Ultimate
Capability Ledger record: the scoring seed was held by Terry, committed
before scoring, and its reveal checked against that commitment
(reveal_verified). That custody fact is the whole tier claim — one bounded
deterministic family, retention checkpoints still pending, promotion none.
Defects are disclosed on the card, not hidden. Public wording/launch and
any promotion require Terry's approval. <a href="./arena-index.html">All Arena draft surfaces</a>.</div>
${html}
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(appDir, 'arena-promo-ultimate-proof-card.html'), page);
console.log(JSON.stringify({
  id: model.capability_id, tier: model.tier, outcome: model.outcome,
  valid: model.valid, baseline: model.baseline.counts,
  candidate: model.candidate.counts,
  transfer: model.candidate.transfer.fully_completed + '/' + model.candidate.transfer.n,
  retention_immediate: model.candidate.retention_immediate.fully_completed + '/' + model.candidate.retention_immediate.n,
  disclosures: model.disclosures.map(d => d.kind),
  card_hash: model.card_hash,
}, null, 1));
