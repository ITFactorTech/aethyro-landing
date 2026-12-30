// Arena checkpoint v1 tamper tests (prereg gates G1-G7 in
// app/arena-ledger-checkpoint-spec.md). Local draft; dummy key only.
import assert from 'node:assert';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCheckpoint, signCheckpoint, verifyCheckpoint, dummyKeyPair,
  DUMMY_KEY_ID, merkleRoot } from '../../../../scripts/arena-checkpoint-lib.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const clone = (o) => JSON.parse(JSON.stringify(o));

const files = fs.readdirSync(path.join(root, 'app'))
  .filter((f) => /^arena-.*-record\.json$/.test(f) && f !== 'arena-ledger-checkpoint-record.json')
  .sort();
const inputs = files.map((f) => ({ file: `app/${f}`,
  data: JSON.parse(fs.readFileSync(path.join(root, 'app', f), 'utf8')) }));
const recordFiles = () => new Map(inputs.map(({ file, data }) => [file, clone(data)]));

// G1 set binding: 46 pilot + 1 promo1, 5 excluded, 188 events.
const unsigned = buildCheckpoint(inputs, { createdAt: '2026-12-30T11:09:28-05:00' });
ok(unsigned.ledger.record_count === 47 && unsigned.ledger.event_count === 188, 'G1 counts');
ok(unsigned.audit.pilot_records === 46 && unsigned.audit.promotion_records === 1, 'G1 tiers');
ok(unsigned.ledger.excluded_non_capability.length === 5, 'G1 excluded listed');
ok(unsigned.audit.promo1.record === 'arena.promo1.two_step_percent' &&
   unsigned.audit.promo1.outcome === 'acquisition' &&
   unsigned.audit.promo1.retention_status === 'pending' &&
   unsigned.audit.promo1.promotion_state === 'none', 'G1 promo1 summary, no promotion');
ok(unsigned.publication.live_write === false &&
   unsigned.publication.status === 'local_draft_unpublished', 'G1 unpublished');

// G4 unsigned is a distinct verdict; required signature fails closed.
let r = verifyCheckpoint(unsigned, recordFiles());
ok(r.verdict === 'UNSIGNED' && r.failures.length === 0, 'G4 unsigned verdict');
r = verifyCheckpoint(unsigned, recordFiles(), { requireSignature: true });
ok(r.verdict === 'FAILED', 'G4 require-signature rejects unsigned');

// G4/G6 dummy-signed verifies only with explicit allow; labelled burned.
const dummy = signCheckpoint(unsigned, dummyKeyPair().privateKey);
ok(dummy.signer.status === 'dummy_test_key_burned' && dummy.signer.key_id === DUMMY_KEY_ID,
  'G6 dummy labelled');
r = verifyCheckpoint(dummy, recordFiles(), { allowDummy: true, requireSignature: true });
ok(r.verdict === 'VERIFIED' && r.failures.length === 0, 'G2/G3/G4 dummy verify + replay all records');
r = verifyCheckpoint(dummy, recordFiles());
ok(r.verdict === 'FAILED' && r.failures.some((f) => f.includes('dummy')), 'G6 dummy rejected by default');

// Committed export equals a fresh deterministic rebuild (dummy key is a
// public test vector, so this is byte-stable).
const committed = JSON.parse(fs.readFileSync(
  path.join(root, 'app/arena-ledger-checkpoint-record.json'), 'utf8'));
ok(JSON.stringify(committed) === JSON.stringify(dummy), 'committed export reproducible');

// G5 tamper battery — every mutation must FAIL.
const tamper = (name, mutate, opts = { allowDummy: true }) => {
  const cp = clone(dummy); const rf = recordFiles();
  mutate(cp, rf);
  const res = verifyCheckpoint(cp, rf, opts);
  ok(res.verdict === 'FAILED', `G5 tamper detected: ${name} (${res.failures[0] || 'no failure!'})`);
};
tamper('promo1 payload count edited in record file', (cp, rf) => {
  rf.get('app/arena-promo1-record.json').events[2].payload.correct_pass = 399;
});
tamper('pilot record dropped from export', (cp) => { cp.ledger.records.splice(0, 1); });
tamper('record file present but unlisted', (cp, rf) => {
  rf.set('app/arena-cap99-record.json', clone(inputs[0].data));
});
tamper('record order swapped', (cp) => {
  [cp.ledger.records[0], cp.ledger.records[1]] = [cp.ledger.records[1], cp.ledger.records[0]];
});
tamper('head hash altered', (cp) => { cp.ledger.records[0].head_hash = '0'.repeat(64); });
tamper('merkle root altered', (cp) => { cp.ledger.merkle_root = '0'.repeat(64); });
tamper('pilot tier laundered to promotion', (cp) => {
  cp.ledger.records.find((x) => x.tier === 'pilot').tier = 'promotion';
});
tamper('signature byte flipped', (cp) => {
  const b = Buffer.from(cp.signature, 'base64'); b[0] ^= 1;
  cp.signature = b.toString('base64');
});
tamper('prev checkpoint digest altered', (cp) => { cp.prev_checkpoint_digest = 'a'.repeat(64); });
tamper('audit promo1 outcome inflated', (cp) => { cp.audit.promo1.promotion_state = 'live'; });
tamper('dummy mislabelled as signed', (cp) => { cp.signer.status = 'signed'; });
tamper('record file deleted', (cp, rf) => { rf.delete('app/arena-cap41-record.json'); });
tamper('excluded file swapped for capability record', (cp, rf) => {
  rf.set(cp.ledger.excluded_non_capability[0], clone(inputs[0].data));
});

// G5 wrong-key signature: ephemeral in-memory key, never stored; its
// signature over the dummy body must not verify, and --pubkey pinning
// must reject a mismatched supplied key.
{
  const other = crypto.generateKeyPairSync('ed25519');
  const cp = clone(dummy);
  const { signedBytes } = await import('../../../../scripts/arena-checkpoint-lib.mjs');
  cp.signature = crypto.sign(null, signedBytes(cp), other.privateKey).toString('base64');
  ok(verifyCheckpoint(cp, recordFiles(), { allowDummy: true }).verdict === 'FAILED',
    'G5 wrong-key signature rejected');
  const otherPem = other.publicKey.export({ format: 'pem', type: 'spki' });
  const res = verifyCheckpoint(dummy, recordFiles(), { allowDummy: true, pubkeyPem: otherPem });
  ok(res.verdict === 'FAILED' && res.failures.some((f) => f.includes('--pubkey')),
    'G4 supplied pubkey must match signer');
  const dummyPem = dummyKeyPair().publicKey.export({ format: 'pem', type: 'spki' });
  ok(verifyCheckpoint(dummy, recordFiles(), { allowDummy: true, pubkeyPem: dummyPem })
    .verdict === 'VERIFIED', 'G4 matching pubkey verifies');
}

// Merkle sanity: order matters, empty set defined.
ok(merkleRoot([]) === crypto.createHash('sha256').update('').digest('hex'), 'merkle empty');
const e = dummy.ledger.records;
ok(merkleRoot(e) === dummy.ledger.merkle_root && merkleRoot([...e].reverse()) !== dummy.ledger.merkle_root,
  'merkle order-sensitive');

console.log(`arena-checkpoint: ${pass} assertions passed`);
