// Build the standalone Terry submit tool: app/arena-organic-submit.html
// with arena-organic-intake.js + arena-organic-activation.js inlined, so
// Terry can open one local file offline. No network/storage/checker.
//   node scripts/arena-organic-submit-tool.mjs [--check] [--out <path>]
// Default out: ../your_files/aethyro-arena-organic-submit-tool-2026-12-30.html
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('..', import.meta.url).pathname;
const read = (p) => readFileSync(root + p, 'utf8');
const sha = (s) => createHash('sha256').update(s, 'utf8').digest('hex');
const intake = read('app/arena-organic-intake.js');
const activation = read('app/arena-organic-activation.js');
let html = read('app/arena-organic-submit.html');
html = html.replace('<script src="arena-organic-intake.js"></script>',
  `<!-- inlined app/arena-organic-intake.js sha256:${sha(intake)} -->\n<script>\n${intake}\n</script>`);
html = html.replace('<script src="arena-organic-activation.js"></script>',
  `<!-- inlined app/arena-organic-activation.js sha256:${sha(activation)} -->\n<script>\n${activation}\n</script>`);
if (html.includes('src="arena-')) { console.error('inline failed'); process.exit(1); }

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const out = outIdx >= 0 ? args[outIdx + 1]
  : root + '../your_files/aethyro-arena-organic-submit-tool-2026-12-30.html';
if (args.includes('--check')) {
  const ok = existsSync(out) && readFileSync(out, 'utf8') === html;
  console.log(`organic-submit-tool check: ${ok ? 'identical' : 'STALE/missing'} ${out}`);
  process.exit(ok ? 0 : 1);
}
writeFileSync(out, html);
console.log(`wrote ${out} sha256:${sha(html)} live_write=false`);
