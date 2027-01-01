// Usage: node scripts/assert-utf8-no-bom.mjs <file...>  exit 1 if any BOM/UTF-16.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const k = createRequire(import.meta.url)('../app/arena-keyless.js');
let bad = 0;
for (const f of process.argv.slice(2)) {
  const r = k.assertUtf8NoBom(readFileSync(f));
  console.log((r.ok ? 'OK ' : 'FAIL ') + f + ' ' + r.encoding);
  if (!r.ok) bad++;
}
process.exit(bad ? 1 : 0);
