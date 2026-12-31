// Builder — Arena Living World draft (local only, no public/merge/deploy).
// Prereg: docs/arena-living-world-prereg-2026-12-30.md
// Validates registry + catalog with their own validators (fail closed),
// folds every registry record's ledger events (chain + transitions
// re-verified in projectWorld), validates the world against all sources,
// and emits app/arena-living-world.json + .html (noindex, holographic).
// --check verifies committed files are byte-identical to a fresh build.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const registryLib = require(join(root, 'app/arena-skill-registry.js'));
const catalogLib = require(join(root, 'app/arena-connectors-catalog.js'));
const worldLib = require(join(root, 'app/arena-living-world.js'));

const reg = JSON.parse(readFileSync(join(root, 'app/arena-skill-registry.json'), 'utf8'));
const regCheck = registryLib.validateRegistry(reg);
if (!regCheck.valid) {
  console.error('FAIL registry invalid, refusing to emit:', regCheck.problems);
  process.exit(1);
}
const catCheck = catalogLib.validateCatalog();
if (!catCheck.ok) {
  console.error('FAIL catalog invalid, refusing to emit:', catCheck.problems);
  process.exit(1);
}
const recordsByPath = {};
for (const e of reg.entries) {
  recordsByPath[e.record.path] =
    JSON.parse(readFileSync(join(root, e.record.path), 'utf8'));
}
let world;
try {
  world = worldLib.projectWorld(reg, recordsByPath, catalogLib.CATALOG);
} catch (err) {
  console.error('FAIL projection refused (fail closed):', err.message);
  process.exit(1);
}
const wCheck = worldLib.validateWorld(world,
  { reg, recordsByPath, catalog: catalogLib.CATALOG });
if (!wCheck.valid) {
  console.error('FAIL world invalid, refusing to emit:', wCheck.problems);
  process.exit(1);
}
const json = JSON.stringify(world, null, 1) + '\n';
const html = worldLib.renderWorldHtml(world);
const jsonPath = join(root, 'app/arena-living-world.json');
const htmlPath = join(root, 'app/arena-living-world.html');
const line = `buildings=${world.summary.buildings} ` +
  `pilot=${world.summary.by_tier.pilot} promotion=${world.summary.by_tier.promotion} ` +
  `ledger_events=${world.summary.ledger_events} docks=${world.summary.docks} ` +
  `dock_categories=${world.summary.dock_categories} feed=${world.live_state.feed} ` +
  `queue=${world.live_state.queue} world_hash=${world.world_hash} ` +
  `source_registry_hash=${world.source.registry_hash}`;

if (process.argv.includes('--check')) {
  const okJson = existsSync(jsonPath) && readFileSync(jsonPath, 'utf8') === json;
  const okHtml = existsSync(htmlPath) && readFileSync(htmlPath, 'utf8') === html;
  console.log(`check json=${okJson} html=${okHtml} ${line}`);
  process.exit(okJson && okHtml ? 0 : 1);
}
writeFileSync(jsonPath, json);
writeFileSync(htmlPath, html);
console.log(`emitted app/arena-living-world.json + .html ${line}`);
