import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runCheckpoint, dueAt, PROMOS, CHECKPOINTS } from '../../../../scripts/arena-retention.mjs';
const require = createRequire(import.meta.url);
const custody = require('../../../../app/arena-custody.js');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
// Public dummy seeds only — rehearsal sets are burned, never evidence.
const script = fileURLToPath(new URL('../../../../scripts/arena-retention.mjs', import.meta.url));
const PAST_SCORING = '2026-11-01T10:57:00-05:00'; // all checkpoints due
for (const promo of ['promo1', 'promo2']) {
  for (const checkpoint of Object.keys(CHECKPOINTS)) {
    const dummy = `public-dummy-seed-${promo}-${checkpoint}-rehearsal`;
    const commitment = custody.commitSeed(dummy, PROMOS[promo].contexts[checkpoint]);
    const out = JSON.parse(execFileSync(process.execPath,
      [script, promo, checkpoint, commitment, '--scoring-at', PAST_SCORING],
      { env: { ...process.env, ARENA_RETENTION_SEED: dummy }, encoding: 'utf8' }));
    const arm = out.arms[checkpoint];
    ok(out.reveal_verified === true && out.context === PROMOS[promo].contexts[checkpoint],
      `${promo} ${checkpoint} reveal+context`);
    ok(arm.counts.n === 200 && arm.counts.fully_completed === 200 &&
       arm.counts.wrong_pass === 0, `${promo} ${checkpoint} dummy 200/200 wrong-PASS 0`);
    ok(/^[0-9a-f]{64}$/.test(arm.set_hash), `${promo} ${checkpoint} set hash`);
    ok(JSON.stringify(out).indexOf(dummy) === -1, `${promo} ${checkpoint} no seed in output`);
    ok(out.timing && out.timing.elapsed_hours >= CHECKPOINTS[checkpoint].hours,
      `${promo} ${checkpoint} timing reported`);
    ok(Object.values(out.frozen_file_sha256).every(h => /^[0-9a-f]{64}$/.test(h)),
      `${promo} ${checkpoint} frozen hashes present`);
  }
}
// Contexts: 6 distinct, none equal to either scoring context.
const ctxs = ['promo1', 'promo2'].flatMap(p =>
  Object.keys(CHECKPOINTS).map(c => PROMOS[p].contexts[c]));
ok(new Set(ctxs).size === 6, 'six distinct retention contexts');
ok(!ctxs.includes(PROMOS.promo1.contexts.scoring) &&
   !ctxs.includes(PROMOS.promo2.contexts.scoring), 'retention contexts != scoring');
// Fail-closed paths (library level).
const dummy = 'public-dummy-seed-retention-reject';
const good = custody.commitSeed(dummy, PROMOS.promo1.contexts['retention-24h']);
const rejects = (fn, re, m) => { let hit = false;
  try { fn(); } catch (e) { hit = re.test(String(e.message)); } ok(hit, m); };
rejects(() => runCheckpoint({ promo: 'promo1', checkpoint: 'retention-24h',
  commitment: '0'.repeat(64), seed: dummy }), /REJECTED/, 'wrong commitment fails closed');
rejects(() => runCheckpoint({ promo: 'promo1', checkpoint: 'scoring',
  commitment: good, seed: dummy }), /not a retention checkpoint/, 'scoring session refused');
rejects(() => runCheckpoint({ promo: 'promo99', checkpoint: 'retention-24h',
  commitment: good, seed: dummy }), /unknown promo/, 'unknown promo refused');
rejects(() => runCheckpoint({ promo: 'promo1', checkpoint: 'retention-24h',
  commitment: 'XYZ', seed: dummy }), /64 lowercase hex/, 'malformed commitment refused');
rejects(() => runCheckpoint({ promo: 'promo1', checkpoint: 'retention-24h',
  commitment: good, seed: '' }), /seed missing/, 'missing seed refused');
// Scoring seed cannot be replayed as a retention seed (context binding):
const scoringCommitment = custody.commitSeed(dummy, PROMOS.promo1.contexts.scoring);
rejects(() => runCheckpoint({ promo: 'promo1', checkpoint: 'retention-24h',
  commitment: scoringCommitment, seed: dummy }), /REJECTED/,
  'scoring commitment rejected at retention checkpoint');
// Early run refused before generation (checkpoint not burned):
rejects(() => runCheckpoint({ promo: 'promo1', checkpoint: 'retention-24h',
  commitment: good, seed: dummy, scoringAt: '2026-12-30T10:57:00-05:00',
  now: '2026-12-30T12:00:00-05:00' }), /not due/, 'early checkpoint refused');
ok(dueAt('2026-12-30T10:57:00-05:00', 'retention-24h').toISOString() ===
   '2026-12-31T15:57:00.000Z', 'dueAt 24h wall-clock');
ok(dueAt('2026-12-30T10:57:00-05:00', 'retention-30d').toISOString() ===
   '2027-01-29T15:57:00.000Z', 'dueAt 30d wall-clock');
// CLI wrong-commitment exit path.
let cliRejected = false;
try {
  execFileSync(process.execPath, [script, 'promo2', 'retention-7d', '0'.repeat(64)],
    { env: { ...process.env, ARENA_RETENTION_SEED: dummy }, encoding: 'utf8', stdio: 'pipe' });
} catch (e) { cliRejected = /REJECTED/.test(String(e.stderr)); }
ok(cliRejected, 'CLI wrong commitment fails closed');
// Windows-safe entry guard present; promo1 broken guard not reused.
const harnessSrc = readFileSync(script, 'utf8');
ok(harnessSrc.includes('pathToFileURL(process.argv[1]).href'), 'Windows-safe guard');
ok(!/import\.meta\.url === `file:\/\//.test(harnessSrc), 'no broken file:// guard');
// Retention seed tool: embedded sha256 + context construction must match
// frozen custody commitSeed for all 6 promo/checkpoint contexts (dummy).
const toolPath = fileURLToPath(new URL(
  '../../../../../your_files/aethyro-arena-retention-seed-tool.html', import.meta.url));
const tool = readFileSync(toolPath, 'utf8');
const shaFn = tool.match(/function sha256Hex\(ascii\) \{[\s\S]*?\n\}/)[0];
const sha256Hex = new Function(shaFn + '; return sha256Hex;')();
for (const promo of ['promo1', 'promo2']) {
  for (const checkpoint of Object.keys(CHECKPOINTS)) {
    const ctx = PROMOS[promo].contexts[checkpoint];
    const viaTool = sha256Hex('aethyro-arena-custody-v1\0seed\0' + ctx + '\0' + dummy);
    ok(viaTool === custody.commitSeed(dummy, ctx),
      `seed tool commitment == custody (${promo} ${checkpoint})`);
  }
}
ok(tool.includes("CAPABILITIES[$('promo').value] + ':' + $('checkpoint').value + '-v1'"),
  'seed tool builds retention context from pickers');
ok(!tool.includes('scoring-v1'), 'seed tool has no scoring context');
console.log(`arena-retention: ${pass} PASS`);
