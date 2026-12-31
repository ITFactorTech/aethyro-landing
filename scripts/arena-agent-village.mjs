// Builder — Arena Agent Village draft (local only, no public/merge/deploy).
// Prereg: docs/arena-agent-village-prereg-2026-12-30.md
// Reads app/arena-skill-registry.json, validates it with the registry's own
// validator (fail closed), projects the village, validates fidelity, and
// emits app/arena-agent-village.json + .html (noindex). --check verifies
// the committed files are byte-identical to a fresh build.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const registryLib = require(join(root, 'app/arena-skill-registry.js'));
const villageLib = require(join(root, 'app/arena-agent-village.js'));

const reg = JSON.parse(readFileSync(join(root, 'app/arena-skill-registry.json'), 'utf8'));
const regCheck = registryLib.validateRegistry(reg);
if (!regCheck.valid) {
  console.error('FAIL registry invalid, refusing to emit:', regCheck.problems);
  process.exit(1);
}
const village = villageLib.projectVillage(reg);
const vCheck = villageLib.validateVillage(village, reg);
if (!vCheck.valid) {
  console.error('FAIL village invalid, refusing to emit:', vCheck.problems);
  process.exit(1);
}
const json = JSON.stringify(village, null, 1) + '\n';
const html = villageLib.renderVillageHtml(village);
const jsonPath = join(root, 'app/arena-agent-village.json');
const htmlPath = join(root, 'app/arena-agent-village.html');

if (process.argv.includes('--check')) {
  const okJson = existsSync(jsonPath) && readFileSync(jsonPath, 'utf8') === json;
  const okHtml = existsSync(htmlPath) && readFileSync(htmlPath, 'utf8') === html;
  console.log(`check json=${okJson} html=${okHtml} plots=${village.summary.total} ` +
    `pilot=${village.summary.by_tier.pilot} promotion=${village.summary.by_tier.promotion} ` +
    `village_hash=${village.village_hash}`);
  process.exit(okJson && okHtml ? 0 : 1);
}
writeFileSync(jsonPath, json);
writeFileSync(htmlPath, html);
console.log(`emitted app/arena-agent-village.json + .html plots=${village.summary.total} ` +
  `pilot=${village.summary.by_tier.pilot} promotion=${village.summary.by_tier.promotion} ` +
  `agents=${village.agents.length} activity_events=${village.activity.activity_events.length} ` +
  `queue=${village.activity.queue} village_hash=${village.village_hash} ` +
  `source_registry_hash=${village.source.registry_hash}`);
