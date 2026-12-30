// Arena organic intake processor (local draft, live_write=false).
// Prereg: docs/arena-organic-activation-prereg-2026-12-30.md
// Usage (real Terry submission, after commitment was sent + recorded):
//   node scripts/arena-organic-process.mjs \
//     --commitment commitment.json --payload payload.json \
//     --commitment-received-at 2026-12-30T15:00:00-05:00 \
//     [--ledger app/arena-organic-ledger.json] [--receipt receipt.json]
// Fixture mode (mechanism test only; can never write a ledger or count):
//   ... --fixture
// Tombstone: node scripts/arena-organic-process.mjs --tombstone <hash>
// Exit 0 = processed/fixture_processed/tombstoned, 2 = rejected/duplicate.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const A = require('../app/arena-organic-activation.js');
const cap41 = require('../app/arena-cap41.js'); // checker of record (chain head)

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--fixture') args.fixture = true;
  else if (a.startsWith('--')) args[a.slice(2)] = process.argv[++i];
}
const ledgerPath = args.ledger || new URL('../app/arena-organic-ledger.json', import.meta.url).pathname;

function emit(receipt, code) {
  const text = JSON.stringify(receipt, null, 2) + '\n';
  if (args.receipt) writeFileSync(args.receipt, text);
  process.stdout.write(text);
  process.exit(code);
}
function loadLedger() {
  if (!existsSync(ledgerPath)) {
    emit({ status: 'rejected', reasons: ['ledger_missing_fail_closed'],
      ledger: ledgerPath, live_write: false }, 2);
  }
  return JSON.parse(readFileSync(ledgerPath, 'utf8'));
}

if (args.tombstone) {
  if (args.fixture) emit({ status: 'rejected',
    reasons: ['fixture_cannot_tombstone'], live_write: false }, 2);
  const r = A.tombstoneEntry(loadLedger(), args.tombstone);
  if (!r.ok) emit({ status: 'rejected', reasons: [r.reason], live_write: false }, 2);
  writeFileSync(ledgerPath, JSON.stringify(r.ledger, null, 2) + '\n');
  emit({ status: 'tombstoned', commitment_hash: args.tombstone,
    organic_new: r.ledger.organic_new,
    organic_new_processed_total: r.ledger.organic_new_processed_total,
    ceiling: A.CEILING, live_write: false }, 0);
}

if (!args.commitment || !args.payload) {
  emit({ status: 'rejected',
    reasons: ['usage: --commitment <file> --payload <file> --commitment-received-at <iso> [--fixture]'],
    live_write: false }, 2);
}
const commitmentFile = JSON.parse(readFileSync(args.commitment, 'utf8'));
const payload = JSON.parse(readFileSync(args.payload, 'utf8'));
const ledger = args.fixture ? A.emptyLedger() : loadLedger();
const r = A.processSubmission({
  commitmentFile, payload, ledger, fixture: !!args.fixture,
  commitmentReceivedAt: args['commitment-received-at'],
  processedAt: new Date().toISOString(),
  checker: (text) => cap41.check(text),
});
const { ledger: _ledger, ...receipt } = r;
receipt.checker_of_record = 'app/arena-cap41.js';
if (r.status === 'processed') {
  // Hash-only ledger write; problem text is never persisted here.
  writeFileSync(ledgerPath, JSON.stringify(r.ledger, null, 2) + '\n');
  receipt.ledger_written = ledgerPath;
}
emit(receipt, (r.status === 'processed' || r.status === 'fixture_processed') ? 0 : 2);
