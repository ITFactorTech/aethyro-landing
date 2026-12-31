// Arena retention checkpoint harness (draft local, Phase 3 arm).
// Promo1 + Promo2 + Promo3 + Promo4 retention-24h / retention-7d / retention-30d, n=200 T0
// each, fresh Terry-held seed + commitment per checkpoint (frozen preregs:
// promo1 custody 2026-12-29, promo2 heterogeneous bundle 2026-12-30, promo3 learned
// dependent induction 2026-12-30, promo4 routed composed bundle 2026-12-30).
// This harness does NOT modify or replace the frozen scorers: it imports
// their frozen runRetention() and frozen custody verifyReveal(), verifying
// reveal against the checkpoint context BEFORE any task is generated and
// failing closed on mismatch. It exists because the frozen promo1 CLI
// entry guard (`file://` + argv[1]) never matches on Windows (disclosed
// in the promo1 scoring receipt); promo2's guard is already Windows-safe
// and this harness gives both promos one identical, tested entry point.
// Seed: env ARENA_RETENTION_SEED only — never argv, never printed, never
// stored. Output: counts/determinations/set hash/frozen-file hashes only.
// No task contents, no seed. One-shot per checkpoint (repeated_runs=0);
// a crash is a receipted invalid evaluation, not a silent retry.
// Scoring sessions are refused here by design — retention only.
// Usage:
//   ARENA_RETENTION_SEED=... node scripts/arena-retention.mjs \
//     promo1 retention-24h <commitment-hex> [--scoring-at <ISO8601>]
//   ARENA_RETENTION_SEED=... node scripts/arena-retention.mjs \
//     promo2 retention-7d <commitment-hex> [--scoring-at <ISO8601>]
// With --scoring-at, the harness refuses to run before the checkpoint is
// due (wall-clock from the scoring session), so a checkpoint cannot be
// burned early; elapsed time is reported in the output either way.
import { createRequire } from 'module';
import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
import * as promo1 from './arena-promo1.mjs';
import * as promo2 from './arena-promo2.mjs';
import * as promo3 from './arena-promo3.mjs';
import * as promo4 from './arena-promo4.mjs';
const require = createRequire(import.meta.url);
const custody = require('../app/arena-custody.js');

export const HARNESS_VERSION = 3; // v2: promo3 added; v3: promo4 added, frozen scorers untouched
export const CHECKPOINTS = {
  'retention-24h': { hours: 24 },
  'retention-7d': { hours: 24 * 7 },
  'retention-30d': { hours: 24 * 30 },
};
export const PROMOS = {
  promo1: {
    capability_id: promo1.CAPABILITY_ID,
    contexts: promo1.CONTEXTS,
    runRetention: promo1.runRetention,
    frozen_files: ['scripts/arena-promo1.mjs', 'scripts/arena-first-capability.mjs',
      'app/arena-cap1.js', 'app/arena-custody.js', 'app/arena-ledger.js'],
  },
  promo2: {
    capability_id: promo2.CAPABILITY_ID,
    contexts: promo2.CONTEXTS,
    runRetention: promo2.runRetention,
    frozen_files: ['scripts/arena-promo2.mjs', 'app/arena-promo2.js',
      'app/arena-cap41.js', 'app/arena-custody.js', 'app/arena-ledger.js'],
  },
  promo3: {
    capability_id: promo3.CAPABILITY_ID,
    contexts: promo3.CONTEXTS,
    runRetention: promo3.runRetention,
    frozen_files: ['scripts/arena-promo3.mjs', 'scripts/arena-cap17.mjs',
      'app/arena-promo3.js', 'app/arena-promo2.js',
      'app/arena-custody.js', 'app/arena-ledger.js'],
  },
  promo4: {
    capability_id: promo4.CAPABILITY_ID,
    contexts: promo4.CONTEXTS,
    runRetention: promo4.runRetention,
    frozen_files: ['scripts/arena-promo4.mjs', 'scripts/arena-promo3.mjs',
      'scripts/arena-cap17.mjs', 'app/arena-promo4.js', 'app/arena-promo3.js',
      'app/arena-custody.js', 'app/arena-ledger.js'],
  },
};

export function dueAt(scoringAtIso, checkpoint) {
  const t = Date.parse(scoringAtIso);
  if (!Number.isFinite(t) || !CHECKPOINTS[checkpoint]) return null;
  return new Date(t + CHECKPOINTS[checkpoint].hours * 3600 * 1000);
}

// sha256 of the frozen files this checkpoint depends on, resolved relative
// to this script (fileURLToPath: Windows drive letters/backslashes safe).
export function frozenHashes(promo) {
  const root = new URL('../', import.meta.url);
  const out = {};
  for (const rel of PROMOS[promo].frozen_files) {
    out[rel] = createHash('sha256')
      .update(readFileSync(fileURLToPath(new URL(rel, root)))).digest('hex');
  }
  return out;
}

export function runCheckpoint({ promo, checkpoint, commitment, seed, scoringAt, now }) {
  const p = PROMOS[promo];
  if (!p) throw new Error('unknown promo: ' + promo + ' (expected promo1|promo2|promo3|promo4)');
  if (!CHECKPOINTS[checkpoint]) {
    throw new Error('refused: ' + checkpoint + ' is not a retention checkpoint ' +
      '(retention-24h|retention-7d|retention-30d); scoring is not run by this harness');
  }
  if (!/^[0-9a-f]{64}$/.test(commitment || '')) {
    throw new Error('refused: commitment must be 64 lowercase hex chars');
  }
  if (!seed) throw new Error('refused: seed missing (env ARENA_RETENTION_SEED)');
  const context = p.contexts[checkpoint];
  let timing = null;
  if (scoringAt) {
    const due = dueAt(scoringAt, checkpoint);
    if (!due) throw new Error('refused: unparseable --scoring-at: ' + scoringAt);
    const at = now ? new Date(now) : new Date();
    if (at < due) {
      throw new Error('refused: checkpoint not due until ' + due.toISOString() +
        ' (wall-clock from scoring); no tasks generated, checkpoint not burned');
    }
    timing = {
      scoring_at: new Date(scoringAt).toISOString(),
      due_at: due.toISOString(),
      run_at: at.toISOString(),
      elapsed_hours: Math.round((at - Date.parse(scoringAt)) / 360000) / 10,
    };
  }
  // Reveal verified BEFORE any task generation; fail closed on mismatch.
  if (!custody.verifyReveal(commitment, seed, context)) {
    throw new Error('REJECTED: seed does not match commitment for context ' +
      context + ' — no tasks generated');
  }
  const out = p.runRetention(seed, checkpoint);
  out.promo = promo;
  out.checkpoint = checkpoint;
  out.context = context;
  out.seed_commitment = commitment;
  out.reveal_verified = true;
  out.harness = { file: 'scripts/arena-retention.mjs', version: HARNESS_VERSION };
  out.frozen_file_sha256 = frozenHashes(promo);
  if (timing) out.timing = timing;
  return out;
}

// Windows-safe entry guard: pathToFileURL normalizes drive letters and
// backslashes (the promo1 frozen guard's failure mode, fixed here).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [promo, checkpoint, commitment] = process.argv.slice(2);
  const si = process.argv.indexOf('--scoring-at');
  const scoringAt = si !== -1 ? process.argv[si + 1] : null;
  if (!promo || !checkpoint || !commitment) {
    console.error('usage: ARENA_RETENTION_SEED=... arena-retention.mjs ' +
      '<promo1|promo2|promo3|promo4> <retention-24h|retention-7d|retention-30d> ' +
      '<commitment-hex> [--scoring-at <ISO8601>]');
    process.exit(1);
  }
  try {
    const out = runCheckpoint({
      promo, checkpoint, commitment,
      seed: process.env.ARENA_RETENTION_SEED, scoringAt,
    });
    console.log(JSON.stringify(out, null, 1));
  } catch (e) {
    console.error(String(e && e.message || e));
    process.exit(1);
  }
}
