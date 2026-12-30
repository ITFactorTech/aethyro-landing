# Arena Capability Ledger — Signed Checkpoint Format v1 (LOCAL DRAFT)

Status: **local draft only. Nothing published, no public chain, no live
write, no promotion.** This document is the preregistration + format spec
for the Phase 2 public-chain *readiness* arm (2026-12-30). It prepares a
format a future public chain could anchor; it does not anchor anything.
Publishing, anchoring, key generation/custody for a real signer, and any
public claim each remain separate Terry taps.

## Why

Each capability record (`app/arena-*-record.json`) is internally
hash-chained (Phase 0 §§17–21, `app/arena-ledger.js`), but nothing binds
the *set* of records together: a record could be dropped, swapped, or
edited-and-rechained and no single artifact would notice. A checkpoint
binds the whole set under one digest + (eventually) one signature, so an
offline auditor with only the export + record files can verify integrity
with no network and no trust in the exporter.

## Preregistration (fixed before building, 2026-12-30)

Scope: signed checkpoint format, offline verification tool, audit export
of promo1 + pilot records, tamper tests. No publishing, no real keys
generated or stored (one clearly-burned dummy test key only, see below).

Gates (all must pass; any FAIL is kept and reported, not tuned away):

- **G1 Set binding** — export covers every `app/arena-*-record.json`:
  capability records (46 pilot + 1 promotion-tier promo1 at prereg time)
  listed individually; non-capability records listed as excluded, never
  silently dropped. Counts in the export must match the directory.
- **G2 Record integrity** — offline verifier re-reads each record file,
  recomputes its digest, replays its events through the existing
  transition validator, reproduces entry hashes + projection, and
  matches head hash / event count / tier against the export. Tier is
  read from the record itself, so pilot→promotion laundering in the
  export is a mismatch, not a claim.
- **G3 Merkle + digest** — Merkle root over record entries and the
  checkpoint digest recompute exactly from the export body.
- **G4 Signature** — Ed25519 signature over the domain-separated
  canonical body verifies against the embedded public key; a supplied
  `--pubkey` must match the embedded key/key_id. Unsigned checkpoint
  verifies as `UNSIGNED` (distinct verdict, never silently OK);
  `--require-signature` makes unsigned a failure.
- **G5 Tamper evidence** — each of these mutations is detected:
  payload count edited in a record file; record dropped from export;
  record order swapped; head hash altered; Merkle root altered;
  tier altered; signature byte flipped; wrong-key signature;
  prev-checkpoint digest altered; export truncated/corrupt JSON.
- **G6 Dummy-key hygiene** — the only signature produced in this arm is
  from the burned dummy key (below), labelled `dummy_test_key_burned`
  in-band; the verifier rejects a dummy-signed checkpoint unless
  `--allow-dummy` is passed explicitly. No private key material is
  written to disk anywhere in this arm.
- **G7 Offline** — verifier uses only Node stdlib + repo files; no
  network, no environment secrets, deterministic exit codes
  (0 = verified as labelled, 1 = verification failure, 2 = usage/IO).

Ceiling: integrity/readiness only. A verified checkpoint proves the
records are the ones exported, **not** that any capability claim is true,
promotion-tier beyond what each record itself states, or public.

## Format v1

```jsonc
{
  "format": "aethyro.arena.capability-ledger.checkpoint",
  "version": 1,
  "checkpoint_digest": "<sha256 hex>",   // see Digest
  "created_at": "<ISO-8601 | null>",     // set at real signing time
  "prev_checkpoint_digest": "<sha256 hex | null>",  // checkpoint chain
  "phase0_sha256": "38c25ace…f4b",
  "ledger": {
    "record_count": 47, "event_count": 188,
    "merkle_root": "<sha256 hex>",
    "records": [                          // sorted by record id
      { "record": "arena.promo1.two_step_percent", "tier": "promotion",
        "file": "app/arena-promo1-record.json", "events": 4,
        "head_hash": "<entry_hash of last event>",
        "record_digest": "<sha256 of canonical whole record file>" }
      // … pilot records, tier "pilot", same shape
    ],
    "excluded_non_capability": ["app/arena-…-record.json", …]
  },
  "audit": {                              // summary, recomputed by verifier
    "pilot_records": 46, "promotion_records": 1,
    "promo1": { "record": "…", "head_hash": "…", "outcome": "acquisition",
                "retention_status": "pending", "promotion_state": "none" },
    "failures": []
  },
  "publication": { "status": "local_draft_unpublished",
                   "public_chain": "none", "live_write": false },
  "signer": { "alg": "ed25519",
              "status": "unsigned_pending_terry_key"
                        | "dummy_test_key_burned" | "signed",
              "key_id": "<first 16 hex of sha256(SPKI DER) | null>",
              "public_key_pem": "<SPKI PEM | null>" },
  "signature": "<base64 Ed25519 | null>"
}
```

Canonical form: `arena-ledger.js` `canonical()` (recursively sorted
keys, JSON scalars). All hashes SHA-256 hex unless stated.

- **record_digest** = sha256(canonical(entire parsed record file)) —
  binds events, audit stream, superseded events, and stored state.
- **Merkle leaf** = sha256("aethyro-arena-checkpoint-leaf-v1:" +
  canonical(record entry)). Internal node = sha256(left_bytes ‖
  right_bytes); an odd trailing node is carried up unchanged (not
  duplicated). Empty set root = sha256 of the empty string.
- **checkpoint_digest** = sha256(canonical(body without
  `checkpoint_digest` and `signature`)).
- **Signed bytes** = UTF-8 `"aethyro-arena-checkpoint-v1\n"` +
  canonical(body without `signature`). Domain separation prevents a
  checkpoint signature being replayed as a signature over anything else.
- **Checkpoint chain**: a later checkpoint sets
  `prev_checkpoint_digest` to the prior checkpoint's digest, so history
  cannot be silently re-based. Genesis checkpoint: `null`.

## Burned dummy key (test vector, not a secret)

Deterministic Ed25519 key derived from the public label
`aethyro-arena-checkpoint-DUMMY-BURNED-never-use-v1`
(seed = sha256(label), PKCS#8 DER prefix). Anyone can reproduce it; it
authenticates **nothing**. It exists so signature code paths and tamper
tests run end-to-end before Terry's real key exists. The verifier
recognises its key_id and rejects it unless `--allow-dummy`. A real
signing key is never generated, stored, or handled by this arm; the
future signing step is Terry-held, like the promo1 seed custody.

## Tools

- `scripts/arena-checkpoint-lib.mjs` — format library (build, digest,
  Merkle, sign-with-supplied-key, verify). Node stdlib only.
- `scripts/arena-checkpoint-export.mjs` — builds the audit export from
  `app/arena-*-record.json` (unsigned by default; `--dummy-sign` for the
  burned-key example). Refuses to write a real signature: there is no
  `--sign-key` path in this arm.
- `scripts/arena-checkpoint-verify.mjs <export.json>
  [--records-dir app] [--pubkey key.pem] [--require-signature]
  [--allow-dummy]` — fully offline verifier.
- `app/arena-ledger-checkpoint-record.json` — the generated export
  (dummy-signed example, labelled in-band). It matches the
  `arena-*-record.json` glob, so builder and verifier self-exclude it
  by name; any *other* unlisted record file is a verification failure
  (a new record means a new checkpoint is due).
- Tests: `supabase/functions/_tests/node/arena-checkpoint.test.mjs`.

## Future public-chain step (NOT done here)

Anchor = publish `checkpoint_digest` (+ signature by Terry's real key)
somewhere append-only. Choice of chain/medium, real key custody, and
the publish itself are Terry's taps. Until then every checkpoint is a
local draft and proves nothing to anyone but a local auditor.

## Receipt (2026-12-30, local draft)

- Export: 47 capability records (46 pilot + promo1 promotion-tier),
  188 events, 5 non-capability records excluded-and-listed.
  Merkle root `aa5ef06a64d1cd21…`, dummy-signed checkpoint digest
  `c0b738143c37ce7e…`, unsigned digest `a0a19be05ce930a5…`.
- Gates G1–G7: **PASS** — `arena-checkpoint.test.mjs` 29/29 assertions
  (13 tamper mutations all detected, wrong-key + pubkey-pinning,
  dummy rejected by default, unsigned distinct + fail-closed under
  `--require-signature`, committed export byte-reproducible).
  Regression: arena-ledger 31/31, arena-promo1 11/11.
- CLI verified end-to-end: dummy export `VERIFIED` only with
  `--allow-dummy` (exit 1 without); unsigned export `UNSIGNED`
  (exit 1 under `--require-signature`).
- No private key material on disk (grep clean); no publishing, no
  public chain, no live write, promotion none. Real signing key +
  anchoring remain Terry taps.
