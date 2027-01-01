// Transfer benchmark CLI. Prereg: docs/prereg-2026-12-31-live-realworld-transfer-lane.md
// Scoring custody: Terry-held seed via ARENA_TRANSFER_SEED env (hidden
// prompt), commitment = sha256("aethyro-arena-custody-v1\0seed\0" +
// context + "\0" + seed), context arena.transfer.unseen_domains:scoring-v1.
// Modes:
//   tasks <commitment>            -> prompts JSON only (no expected answers)
//   score <commitment> <answers>  -> scored receipt JSON
//   baseline <commitment>         -> Promo Ultimate checker on prompts
// Wrong seed: exit 1, no output. One-shot scoring; output JSON only.
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const bench = require('../app/arena-transfer-bench.js');
const CONTEXT = 'arena.transfer.unseen_domains:scoring-v1';
const [mode, commitment, answersPath] = process.argv.slice(2);
const seed = process.env.ARENA_TRANSFER_SEED || '';
const commit = createHash('sha256')
  .update('aethyro-arena-custody-v1\0seed\0' + CONTEXT + '\0' + seed, 'utf8').digest('hex');
if (!seed || commit !== commitment) { console.error('seed commitment mismatch'); process.exit(1); }
const seedInt = parseInt(createHash('sha256').update(seed, 'utf8').digest('hex').slice(0, 8), 16);
const tasks = bench.generate(seedInt, bench.BARS.n_per_domain);
if (mode === 'tasks') {
  console.log(JSON.stringify({ context: CONTEXT, n: tasks.length,
    tasks: tasks.map(({ id, domain, prompt }) => ({ id, domain, prompt })) }, null, 2));
} else if (mode === 'score') {
  const answers = JSON.parse(readFileSync(answersPath, 'utf8'));
  console.log(JSON.stringify({ context: CONTEXT, seed_commitment: commitment,
    reveal_verified: true, ...bench.score(tasks, answers) }, null, 2));
} else if (mode === 'baseline') {
  const ultimate = require('../app/arena-promo-ultimate.js');
  const verdicts = {};
  for (const t of tasks) {
    const v = ultimate.check(t.prompt).verdict;
    verdicts[v] = (verdicts[v] || 0) + 1;
  }
  console.log(JSON.stringify({ context: CONTEXT, baseline: 'arena-promo-ultimate',
    n: tasks.length, verdicts }, null, 2));
} else { console.error('mode tasks|score|baseline'); process.exit(2); }
