// Arena custody CLI (prep, local only). Seed via env ARENA_CUSTODY_SEED
// only — never argv (visible in ps), never printed or stored.
// Usage:
//   ARENA_CUSTODY_SEED=... node scripts/arena-custody.mjs commit <context>
//   ARENA_CUSTODY_SEED=... node scripts/arena-custody.mjs verify-reveal <context> <commitment-hex>
//   node scripts/arena-custody.mjs set-hash <tasks.json>
//   node scripts/arena-custody.mjs verify-set <set-hash-hex> <tasks.json>
// Exit 0 = verified/built, 1 = rejected/usage. Output never contains seed.
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const custody = require('../app/arena-custody.js');
const [cmd, a, b] = process.argv.slice(2);
const seed = process.env.ARENA_CUSTODY_SEED;
function fail(msg) { console.error(msg); process.exit(1); }
if (cmd === 'commit') {
  if (!seed || !a) fail('usage: ARENA_CUSTODY_SEED=... commit <context>');
  const c = custody.commitSeed(seed, a);
  if (!c) fail('commitment failed (fail-closed)');
  console.log(JSON.stringify({ context: a, seed_commitment: c, version: custody.VERSION }));
} else if (cmd === 'verify-reveal') {
  if (!seed || !a || !b) fail('usage: ARENA_CUSTODY_SEED=... verify-reveal <context> <commitment-hex>');
  const ok = custody.verifyReveal(b, seed, a);
  console.log(JSON.stringify({ context: a, reveal_verified: ok }));
  process.exit(ok ? 0 : 1);
} else if (cmd === 'set-hash' || cmd === 'verify-set') {
  const file = cmd === 'set-hash' ? a : b;
  if (!file || (cmd === 'verify-set' && !a)) fail('usage: set-hash <tasks.json> | verify-set <hex> <tasks.json>');
  let tasks;
  try { tasks = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { fail('cannot read/parse tasks file'); }
  if (cmd === 'set-hash') {
    const h = custody.hashTaskSet(tasks);
    if (!h) fail('set hash failed (fail-closed)');
    console.log(JSON.stringify({ n: Array.isArray(tasks) ? tasks.length : null, set_hash: h }));
  } else {
    const ok = custody.verifyTaskSet(a, tasks);
    console.log(JSON.stringify({ set_verified: ok }));
    process.exit(ok ? 0 : 1);
  }
} else {
  fail('usage: commit|verify-reveal|set-hash|verify-set');
}
