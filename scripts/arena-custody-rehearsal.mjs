// Run custody rehearsal with a PUBLIC dummy seed (not a secret).
// Prereg: prereg-2026-12-29-arena-custody-rehearsal-cap10-sequences.md Arm A.
import { createRequire } from 'module';
import crypto from 'crypto';
import fs from 'fs';
const require = createRequire(import.meta.url);
const rehearsal = require('../app/arena-custody-rehearsal.js');
const shaFile = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const DUMMY_SEED = 'dummy-public-rehearsal-seed-not-a-secret';
const out = rehearsal.runRehearsal(DUMMY_SEED, {
  prereg_hash: shaFile(new URL('../../goals/aethyro-com-audit-fixes-pr-211/hidden_files/prereg-2026-12-29-arena-custody-rehearsal-cap10-sequences.md', import.meta.url)),
  generator_hash: shaFile(new URL('../app/arena-custody-rehearsal.js', import.meta.url)),
  candidate_hash: shaFile(new URL('../app/arena-custody.js', import.meta.url)),
  timestamp: '2026-12-29T20:28:00-05:00',
});
if (!out || !out.all_steps_pass) { console.error('REHEARSAL FAILED', out && out.steps); process.exit(1); }
console.log(JSON.stringify(out, null, 1));
