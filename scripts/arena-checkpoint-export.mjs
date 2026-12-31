// Arena checkpoint audit export builder (LOCAL DRAFT, unpublished).
// Reads app/arena-*-record.json, emits checkpoint v1 JSON.
// Default: unsigned (pending Terry's real key — never generated here).
// --dummy-sign: sign with the burned dummy test key, labelled in-band.
// There is deliberately NO --sign-key path in this arm.
// Usage: node scripts/arena-checkpoint-export.mjs [--dummy-sign]
//          [--created-at ISO] [--prev <digest>] [--out path]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCheckpoint, signCheckpoint, dummyKeyPair, verifyCheckpoint }
  from './arena-checkpoint-lib.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };

const files = fs.readdirSync(path.join(root, 'app'))
  // checkpoint file itself is self-excluded from its own export
  .filter((f) => /^arena-.*-record\.json$/.test(f) && f !== 'arena-ledger-checkpoint-record.json').sort();
const inputs = files.map((f) => ({
  file: `app/${f}`,
  data: JSON.parse(fs.readFileSync(path.join(root, 'app', f), 'utf8')),
}));

let cp = buildCheckpoint(inputs, {
  createdAt: opt('--created-at'),
  prevCheckpointDigest: opt('--prev'),
});
if (args.includes('--dummy-sign')) cp = signCheckpoint(cp, dummyKeyPair().privateKey);

// Self-check before emitting anything: fail closed.
const recordFiles = new Map(inputs.map(({ file, data }) => [file, data]));
const check = verifyCheckpoint(cp, recordFiles, { allowDummy: true });
if (check.verdict === 'FAILED') {
  console.error(JSON.stringify({ export: 'FAILED', failures: check.failures }, null, 1));
  process.exit(1);
}
const out = opt('--out');
const text = JSON.stringify(cp, null, 1) + '\n';
if (out) { fs.writeFileSync(path.resolve(root, out), text); }
else process.stdout.write(text);
console.error(`checkpoint ${check.verdict} signer=${check.signer_status} ` +
  `records=${cp.ledger.record_count} events=${cp.ledger.event_count} ` +
  `merkle=${cp.ledger.merkle_root.slice(0, 16)}… digest=${cp.checkpoint_digest.slice(0, 16)}… ` +
  `local draft, unpublished`);
