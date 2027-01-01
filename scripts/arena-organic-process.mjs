// Arena organic intake processor (local draft, live_write=false).
// Preregs: docs/arena-organic-activation-prereg-2026-12-30.md,
//          docs/prereg-2026-12-31-organic-intake-complete.md
// Step 1 (record hash-only commitment BEFORE reveal):
//   node scripts/arena-organic-process.mjs --record-commitment \
//     --commitment commitment.json [--received-at <iso>]
// Step 2 (reveal + process; requires pending registry entry):
//   node scripts/arena-organic-process.mjs \
//     --commitment commitment.json --payload payload.json
// Fixture mode (mechanism test only; never writes ledger/registry, never counts):
//   ... --fixture --commitment-received-at <iso>
// Tombstone: node scripts/arena-organic-process.mjs --tombstone <hash>
// JSON reads are PowerShell-encoding safe (UTF-16/BOM) via arena-json-file.
// Exit 0 = recorded/processed/fixture_processed/tombstoned, 2 = rejected/duplicate.
import { writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { readJsonFile } from './arena-json-file.mjs';
const require = createRequire(import.meta.url);
const A = require('../app/arena-organic-activation.js');
const ultimate = require('../app/arena-promo-ultimate.js');
const cap41 = require('../app/arena-cap41.js');

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--fixture') args.fixture = true;
  else if (a === '--record-commitment') args.recordCommitment = true;
  else if (a.startsWith('--')) args[a.slice(2)] = process.argv[++i];
}
const ledgerPath = args.ledger ||
  new URL('../app/arena-organic-ledger.json', import.meta.url).pathname;
const registryPath = args.registry ||
  new URL('../app/arena-organic-commitments.json', import.meta.url).pathname;

function emit(receipt, code) {
  const text = JSON.stringify(receipt, null, 2) + '\n';
  if (args.receipt) writeFileSync(args.receipt, text);
  process.stdout.write(text);
  process.exit(code);
}
function loadJson(path, label) {
  if (!existsSync(path)) {
    emit({ status: 'rejected', reasons: [label + '_missing_fail_closed'],
      path, live_write: false }, 2);
  }
  try { return readJsonFile(path); } catch {
    emit({ status: 'rejected', reasons: [label + '_unreadable_fail_closed'],
      path, live_write: false }, 2);
  }
}
const loadLedger = () => loadJson(ledgerPath, 'ledger');
const loadRegistry = () => loadJson(registryPath, 'commitment_registry');

// Checker routing: Promo Ultimate first (delegates Promo6 lineage);
// cap41 only on ABSTAIN. REJECT from either is final — no checker shopping.
function checker(text) {
  const u = ultimate.check(text);
  if (u && (u.verdict === 'ANSWER' || u.verdict === 'REJECT'))
    return { verdict: u.verdict, kind: 'promo_ultimate:' + (u.kind || 'unknown') };
  const c = cap41.check(text);
  return { verdict: c && c.verdict, kind: 'cap41:' + ((c && c.kind) || 'unknown') };
}

if (args.recordCommitment) {
  if (args.fixture) emit({ status: 'rejected',
    reasons: ['fixture_cannot_record_commitment'], live_write: false }, 2);
  if (!args.commitment) emit({ status: 'rejected',
    reasons: ['usage: --record-commitment --commitment <file> [--received-at <iso>]'],
    live_write: false }, 2);
  const commitmentFile = loadJson(args.commitment, 'commitment');
  const receivedAt = args['received-at'] || new Date().toISOString();
  const r = A.recordCommitment(loadRegistry(), commitmentFile, receivedAt);
  const { registry, ...receipt } = r;
  if (r.status === 'recorded') {
    writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n');
    receipt.registry_written = registryPath;
    receipt.next_step = 'Commitment recorded. Terry may now reveal the payload.';
  }
  emit(receipt, r.status === 'recorded' ? 0 : 2);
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
    reasons: ['usage: --record-commitment --commitment <file> | --commitment <file> --payload <file> [--fixture --commitment-received-at <iso>]'],
    live_write: false }, 2);
}
const commitmentFile = loadJson(args.commitment, 'commitment');
const payload = loadJson(args.payload, 'payload');
const ledger = args.fixture ? A.emptyLedger() : loadLedger();
const registry = args.fixture ? null : loadRegistry();
// Received-at comes from the registry record; an explicit arg must match it
// (enforced in processSubmission), never override it silently.
let receivedAt = args['commitment-received-at'];
if (registry && !receivedAt && commitmentFile &&
    typeof commitmentFile.commitment_hash === 'string') {
  const pending = A.pendingCommitment(registry, commitmentFile.commitment_hash);
  if (pending) receivedAt = pending.commitment_received_at;
}
const r = A.processSubmission({
  commitmentFile, payload, ledger, fixture: !!args.fixture,
  commitmentRegistry: registry,
  commitmentReceivedAt: receivedAt,
  processedAt: new Date().toISOString(),
  checker,
});
const { ledger: _ledger, commitmentRegistry, ...receipt } = r;
receipt.checker_of_record = 'app/arena-promo-ultimate.js -> app/arena-cap41.js on ABSTAIN';
if (r.status === 'processed') {
  // Hash-only ledger + registry writes; problem text is never persisted.
  writeFileSync(ledgerPath, JSON.stringify(r.ledger, null, 2) + '\n');
  receipt.ledger_written = ledgerPath;
  if (commitmentRegistry) {
    writeFileSync(registryPath, JSON.stringify(commitmentRegistry, null, 2) + '\n');
    receipt.registry_written = registryPath;
    receipt.commitment_registry_pending = commitmentRegistry.pending;
  }
}
emit(receipt, (r.status === 'processed' || r.status === 'fixture_processed') ? 0 : 2);
