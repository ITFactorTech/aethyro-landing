// Arena Capability Ledger checkpoint v1 — format library (LOCAL DRAFT).
// Spec/prereg: app/arena-ledger-checkpoint-spec.md. Node stdlib only,
// fully offline. No publishing, no real keys: the only key this library
// can produce is the burned dummy test key. Signing with a real key is
// a future Terry-held step; signCheckpoint() accepts a KeyObject supplied
// by that future caller and never reads/writes key material itself.
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');

export const FORMAT = 'aethyro.arena.capability-ledger.checkpoint';
export const VERSION = 1;
export const PHASE0 = '38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b';
const DOMAIN = 'aethyro-arena-checkpoint-v1\n';
const LEAF_PREFIX = 'aethyro-arena-checkpoint-leaf-v1:';
export const DUMMY_LABEL = 'aethyro-arena-checkpoint-DUMMY-BURNED-never-use-v1';

export const sha256hex = (s) =>
  crypto.createHash('sha256').update(s, 'utf8').digest('hex');
export const canonical = L.canonical;

// --- Burned dummy key: deterministic, public, authenticates nothing. ---
export function dummyKeyPair() {
  const seed = crypto.createHash('sha256').update(DUMMY_LABEL, 'utf8').digest();
  // PKCS#8 DER prefix for Ed25519 + 32-byte seed (RFC 8410).
  const der = Buffer.concat([
    Buffer.from('302e020100300506032b657004220420', 'hex'), seed]);
  const privateKey = crypto.createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
  return { privateKey, publicKey: crypto.createPublicKey(privateKey) };
}
export function keyIdOf(publicKey) {
  const der = publicKey.export({ format: 'der', type: 'spki' });
  return crypto.createHash('sha256').update(der).digest('hex').slice(0, 16);
}
export const DUMMY_KEY_ID = keyIdOf(dummyKeyPair().publicKey);

// --- Merkle root over record entries (odd node carried up unchanged). ---
export function merkleRoot(entries) {
  if (!entries.length) return sha256hex('');
  let level = entries.map((e) => Buffer.from(sha256hex(LEAF_PREFIX + canonical(e)), 'hex'));
  while (level.length > 1) {
    const next = [];
    for (let i = 0; i < level.length; i += 2) {
      if (i + 1 === level.length) next.push(level[i]);
      else next.push(crypto.createHash('sha256')
        .update(Buffer.concat([level[i], level[i + 1]])).digest());
    }
    level = next;
  }
  return level[0].toString('hex');
}

// --- Record entry + audit summary from parsed record files. ---
// inputs: [{file:'app/arena-x-record.json', data:<parsed json>}]
export function buildLedgerSection(inputs) {
  const records = [], excluded = [], failures = [];
  for (const { file, data } of inputs) {
    if (!Array.isArray(data.events) || !data.events.length) { excluded.push(file); continue; }
    const tier = data.events[0]?.payload?.tier;
    if (!['pilot', 'promotion'].includes(tier))
      failures.push(`${file}: unknown tier ${JSON.stringify(tier)}`);
    records.push({
      record: data.record, tier, file, events: data.events.length,
      head_hash: data.events[data.events.length - 1].entry_hash,
      record_digest: sha256hex(canonical(data)),
    });
  }
  records.sort((a, b) => (a.record < b.record ? -1 : a.record > b.record ? 1 : 0));
  excluded.sort();
  const dupes = records.filter((r, i) => i && r.record === records[i - 1].record);
  if (dupes.length) failures.push(`duplicate record ids: ${dupes.map((d) => d.record).join(',')}`);
  return {
    ledger: {
      record_count: records.length,
      event_count: records.reduce((a, r) => a + r.events, 0),
      merkle_root: merkleRoot(records), records,
      excluded_non_capability: excluded,
    },
    failures,
  };
}

export function auditSummary(inputs, records) {
  const byId = new Map(inputs.map(({ data }) => [data.record, data]));
  const promo = records.filter((r) => r.tier === 'promotion');
  const p1 = promo.find((r) => r.record === 'arena.promo1.two_step_percent');
  const st = p1 ? byId.get(p1.record)?.state : null;
  return {
    pilot_records: records.filter((r) => r.tier === 'pilot').length,
    promotion_records: promo.length,
    promo1: p1 ? {
      record: p1.record, head_hash: p1.head_hash,
      outcome: st?.capability_outcome ?? null,
      retention_status: st?.retention_status ?? null,
      promotion_state: st?.promotion_state ?? null,
    } : null,
    failures: [],
  };
}

export function buildCheckpoint(inputs, { createdAt = null, prevCheckpointDigest = null } = {}) {
  const { ledger, failures } = buildLedgerSection(inputs);
  const body = {
    format: FORMAT, version: VERSION, created_at: createdAt,
    prev_checkpoint_digest: prevCheckpointDigest, phase0_sha256: PHASE0,
    ledger, audit: auditSummary(inputs, ledger.records),
    publication: { status: 'local_draft_unpublished', public_chain: 'none', live_write: false },
    signer: { alg: 'ed25519', status: 'unsigned_pending_terry_key', key_id: null, public_key_pem: null },
    signature: null,
  };
  body.audit.failures = failures;
  body.checkpoint_digest = checkpointDigest(body);
  return body;
}

const without = (obj, keys) =>
  Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));
export const checkpointDigest = (cp) =>
  sha256hex(canonical(without(cp, ['checkpoint_digest', 'signature'])));
export const signedBytes = (cp) =>
  Buffer.from(DOMAIN + canonical(without(cp, ['signature'])), 'utf8');

// Sign with a caller-supplied KeyObject. Dummy key => forced dummy label,
// so a dummy signature can never masquerade as a real one.
export function signCheckpoint(cp, privateKey) {
  const publicKey = crypto.createPublicKey(privateKey);
  const key_id = keyIdOf(publicKey);
  const out = { ...cp, signer: {
    alg: 'ed25519',
    status: key_id === DUMMY_KEY_ID ? 'dummy_test_key_burned' : 'signed',
    key_id,
    public_key_pem: publicKey.export({ format: 'pem', type: 'spki' }),
  } };
  out.checkpoint_digest = checkpointDigest(out);
  out.signature = crypto.sign(null, signedBytes(out), privateKey).toString('base64');
  return out;
}

// Replay one record through the transition validator; return failures[].
export function replayRecord(data) {
  const failures = [], ledger = L.createLedger();
  data.events.forEach((ev, i) => {
    const r = ledger.append({ type: ev.type, capability_id: ev.capability_id,
      payload: ev.payload, timestamp: ev.timestamp });
    if (!r.ok) failures.push(`event ${i} ${ev.type} rejected on replay: ${r.reason}`);
    else {
      if (r.entry.entry_hash !== ev.entry_hash) failures.push(`event ${i} entry_hash mismatch`);
      if (r.entry.prev_hash !== ev.prev_hash) failures.push(`event ${i} prev_hash mismatch`);
    }
  });
  const chain = ledger.verifyChain();
  if (!chain.ok) failures.push(`chain verify failed at ${chain.at}: ${chain.reason}`);
  if (data.state && canonical(ledger.state(data.record)) !== canonical(data.state))
    failures.push('projection != stored state');
  return failures;
}

// Verify a checkpoint. recordFiles: Map file -> parsed data (optional;
// when given, every listed/excluded file must be present and match, and
// no unlisted record file may exist). opts: {pubkeyPem, requireSignature,
// allowDummy}. Returns {verdict:'VERIFIED'|'UNSIGNED'|'FAILED', failures, signer_status}.
export function verifyCheckpoint(cp, recordFiles = null, opts = {}) {
  const failures = [];
  const fail = (m) => failures.push(m);
  if (!cp || typeof cp !== 'object') return { verdict: 'FAILED', failures: ['not an object'] };
  if (cp.format !== FORMAT) fail(`format != ${FORMAT}`);
  if (cp.version !== VERSION) fail(`version != ${VERSION}`);
  if (cp.phase0_sha256 !== PHASE0) fail('phase0_sha256 mismatch');
  if (cp.publication?.live_write !== false) fail('publication.live_write must be false in draft v1');
  if (cp.prev_checkpoint_digest !== null &&
      !/^[0-9a-f]{64}$/.test(cp.prev_checkpoint_digest || ''))
    fail('prev_checkpoint_digest must be null or sha256 hex');
  if (checkpointDigest(cp) !== cp.checkpoint_digest) fail('checkpoint_digest mismatch');

  const records = cp.ledger?.records;
  if (!Array.isArray(records)) { fail('ledger.records missing'); }
  else {
    if (cp.ledger.record_count !== records.length) fail('record_count mismatch');
    if (cp.ledger.event_count !== records.reduce((a, r) => a + r.events, 0))
      fail('event_count mismatch');
    const sorted = [...records].sort((a, b) => (a.record < b.record ? -1 : 1));
    if (canonical(sorted) !== canonical(records)) fail('records not sorted by record id');
    if (merkleRoot(records) !== cp.ledger.merkle_root) fail('merkle_root mismatch');
    const pilot = records.filter((r) => r.tier === 'pilot').length;
    const promo = records.filter((r) => r.tier === 'promotion').length;
    if (pilot + promo !== records.length) fail('unknown tier in records');
    if (cp.audit?.pilot_records !== pilot) fail('audit.pilot_records mismatch');
    if (cp.audit?.promotion_records !== promo) fail('audit.promotion_records mismatch');
    const p1 = records.find((r) => r.record === 'arena.promo1.two_step_percent');
    if (!p1) fail('promo1 record missing from export');
    else if (cp.audit?.promo1?.head_hash !== p1.head_hash) fail('audit.promo1 head mismatch');
  }

  if (recordFiles && Array.isArray(records)) {
    const listed = new Set([...records.map((r) => r.file),
      ...(cp.ledger.excluded_non_capability || [])]);
    for (const f of recordFiles.keys())
      if (!listed.has(f)) fail(`unlisted record file present: ${f} (dropped from export?)`);
    for (const r of records) {
      const data = recordFiles.get(r.file);
      if (!data) { fail(`record file missing: ${r.file}`); continue; }
      if (sha256hex(canonical(data)) !== r.record_digest)
        fail(`${r.file}: record_digest mismatch (file edited since export)`);
      if (data.record !== r.record) fail(`${r.file}: record id mismatch`);
      if (!Array.isArray(data.events) || data.events.length !== r.events)
        fail(`${r.file}: event count mismatch`);
      else {
        if (data.events[data.events.length - 1].entry_hash !== r.head_hash)
          fail(`${r.file}: head_hash mismatch`);
        if (data.events[0]?.payload?.tier !== r.tier)
          fail(`${r.file}: tier mismatch export=${r.tier} record=${data.events[0]?.payload?.tier}`);
        replayRecord(data).forEach((m) => fail(`${r.file}: ${m}`));
      }
    }
    for (const f of cp.ledger.excluded_non_capability || []) {
      const data = recordFiles.get(f);
      if (!data) fail(`excluded file missing: ${f}`);
      else if (Array.isArray(data.events) && data.events.length)
        fail(`${f}: listed excluded but has capability events`);
    }
  }

  // Signature / signer status — fail closed, dummy never silently OK.
  const status = cp.signer?.status;
  let verdict = null;
  if (cp.signature == null) {
    if (status !== 'unsigned_pending_terry_key') fail(`unsigned but signer.status=${status}`);
    if (cp.signer?.key_id != null || cp.signer?.public_key_pem != null)
      fail('unsigned but signer key fields set');
    if (opts.requireSignature) fail('signature required but checkpoint is unsigned');
    verdict = 'UNSIGNED';
  } else {
    if (!['signed', 'dummy_test_key_burned'].includes(status))
      fail(`signed but signer.status=${status}`);
    let pub = null;
    try { pub = crypto.createPublicKey(cp.signer.public_key_pem); }
    catch { fail('embedded public_key_pem unparseable'); }
    if (pub) {
      if (keyIdOf(pub) !== cp.signer.key_id) fail('key_id does not match embedded public key');
      const isDummy = cp.signer.key_id === DUMMY_KEY_ID;
      if (isDummy && status !== 'dummy_test_key_burned') fail('dummy key mislabelled as real');
      if (!isDummy && status === 'dummy_test_key_burned') fail('non-dummy key labelled dummy');
      if (isDummy && !opts.allowDummy)
        fail('dummy_test_key_burned signature rejected (pass --allow-dummy for the test example)');
      let ok = false;
      try { ok = crypto.verify(null, signedBytes(cp), pub,
        Buffer.from(cp.signature, 'base64')); } catch { ok = false; }
      if (!ok) fail('Ed25519 signature does not verify');
      if (opts.pubkeyPem) {
        let supplied = null;
        try { supplied = crypto.createPublicKey(opts.pubkeyPem); }
        catch { fail('supplied --pubkey unparseable'); }
        if (supplied && keyIdOf(supplied) !== cp.signer.key_id)
          fail('supplied --pubkey does not match signer key_id');
      }
    }
    verdict = 'VERIFIED';
  }
  if (failures.length) verdict = 'FAILED';
  return { verdict, failures, signer_status: status ?? null,
    checkpoint_digest: cp.checkpoint_digest ?? null };
}
