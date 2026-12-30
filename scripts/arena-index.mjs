// Builder — Arena draft surfaces index (local only, no public/merge/deploy).
// Prereg: docs/arena-index-prereg-2026-12-30.md
// Reads the real source files, fills counts from them, validates the
// manifest (fail closed), checks every link target exists and every HTML
// target is noindex, and emits app/arena-index.json + .html (noindex).
// --check verifies the emitted files are byte-identical to a fresh build.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const idx = require(join(root, 'app/arena-index.js'));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

export function readFacts(base = root) {
  const reg = readJson('app/arena-skill-registry.json');
  const pc = readJson('app/arena-proof-cards.json');
  const vil = readJson('app/arena-agent-village.json');
  const sea = readJson('app/arena-seasons.json');
  const pro = readJson('app/arena-promo1-proof-card.json');
  if (reg.public_claim !== false || reg.live_write !== false ||
      reg.promotion !== 'none') throw new Error('registry authority flags not draft-safe');
  return {
    registry: { total: reg.summary.total, pilot: reg.summary.by_tier.pilot,
      promotion: reg.summary.by_tier.promotion, hash: reg.registry_hash },
    proof_cards: { count: pc.cards.length },
    village: { total: vil.summary.total, pilot: vil.summary.by_tier.pilot,
      promotion: vil.summary.by_tier.promotion, agents: vil.agents.length,
      activity_events: vil.activity.activity_events.length,
      queue: vil.activity.queue },
    seasons: { synthetic: sea.synthetic === true },
    promo1: { tier: pro.model.tier, capability_id: pro.model.capability_id },
  };
}

// Every linked target must exist; every HTML target must be noindex.
// Returns a list of problems (empty = clean). `read` is injectable for tests.
export function checkTargets(model, read = (href) => {
  const p = join(root, 'app', href.replace(/^\.\//, ''));
  return existsSync(p) ? readFileSync(p, 'utf8') : null;
}) {
  const problems = [];
  for (const e of model.entries) {
    const body = read(e.href);
    if (body == null) { problems.push('missing_target:' + e.id); continue; }
    if (e.href.endsWith('.html') &&
        !/<meta[^>]+name="robots"[^>]+noindex/.test(body)) {
      problems.push('target_not_noindex:' + e.id);
    }
    if (/https?:\/\//.test(e.href)) problems.push('external_href:' + e.id);
  }
  return problems;
}

export function build() {
  const facts = readFacts();
  const model = idx.buildIndex(facts);
  const v = idx.validateIndex(model, facts);
  if (!v.valid) throw new Error('index invalid: ' + v.problems.join(', '));
  const problems = checkTargets(model);
  if (problems.length) throw new Error('target check failed: ' + problems.join(', '));
  return { model, json: JSON.stringify(model, null, 1) + '\n',
    html: idx.renderIndexHtml(model) };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const { model, json, html } = build();
  const jsonPath = join(root, 'app/arena-index.json');
  const htmlPath = join(root, 'app/arena-index.html');
  if (process.argv.includes('--check')) {
    const okJson = existsSync(jsonPath) && readFileSync(jsonPath, 'utf8') === json;
    const okHtml = existsSync(htmlPath) && readFileSync(htmlPath, 'utf8') === html;
    console.log(`check json=${okJson} html=${okHtml} surfaces=${model.entries.length} ` +
      `registry=${model.facts.registry.total} (${model.facts.registry.pilot} pilot + ` +
      `${model.facts.registry.promotion} promotion) proof_cards=${model.facts.proof_cards.count} ` +
      `index_hash=${model.index_hash}`);
    process.exit(okJson && okHtml ? 0 : 1);
  }
  writeFileSync(jsonPath, json);
  writeFileSync(htmlPath, html);
  console.log(`emitted app/arena-index.json + .html surfaces=${model.entries.length} ` +
    `index_hash=${model.index_hash}`);
}
