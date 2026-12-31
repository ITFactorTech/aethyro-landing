// Build living-world surfaces model + holographic HTML from the recorded
// living-world projection summary. Draft only; counts fidelity enforced.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const S = require(join(root, 'app/arena-world-surfaces.js'));
const world = JSON.parse(readFileSync(join(root, 'app/arena-living-world.json'), 'utf8'));
const model = S.buildModel(world.summary);
const check = S.validateModel(model, world.summary);
if (!check.valid) { console.error(check.problems); process.exit(1); }
writeFileSync(join(root, 'app/arena-world-surfaces.json'),
  JSON.stringify(model, null, 1) + '\n');
writeFileSync(join(root, 'app/arena-world-surfaces.html'), S.renderHtml(model));
console.log('surfaces', model.counts.surfaces, 'buildings', model.counts.buildings,
  'docks', model.counts.docks, 'events', model.counts.ledger_events,
  'hash', model.model_hash.slice(0, 12));
