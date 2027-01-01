// Keyless audit + deterministic replay + shadow journal. No network, no keys.
// Scans app/*record.json + live/transfer receipts for secret patterns,
// live_write/public_claim true, PASS without reveal; replays pinned
// fixtures through drift suite; writes app/arena-keyless-receipt.json.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const live = require('../app/arena-live-verify.js');
const solver = require('../app/arena-transfer-solver.js');
const k = require('../app/arena-keyless.js');
const appDir = new URL('../app/', import.meta.url);
// Exclude this receipt itself: a self-hash can never match its own file.
const names = readdirSync(appDir).filter(n =>
  /record\.json$|receipt\.json$|scoring\.json$|ledger\.json$/.test(n)
  && n !== 'arena-keyless-receipt.json');
const records = names.map(name => {
  const text = readFileSync(new URL(name, appDir), 'utf8');
  let parsed = null; try { parsed = JSON.parse(text); } catch {}
  return { name, text, parsed,
    sha256: createHash('sha256').update(text).digest('hex') };
});
const audit = k.auditRecords(records);
const fxText = readFileSync(new URL('../app/arena-keyless-fixtures.json', import.meta.url), 'utf8');
const fx = JSON.parse(fxText);
const fixturesSha256 = createHash('sha256').update(fxText).digest('hex');
const meta = s => ({ url: fx.sources[s].url, fetched_at: fx.pinned_at,
  payload_sha256: fx.sources[s].payload_sha256 });
const drift = k.driftSuite(live, { sec: fx.sec, arxiv: fx.arxiv, openalex: fx.openalex }, meta);
const comp = k.compose(solver, [
  { label: 'fx', prompt: 'Convert 100 units at a rate of 2 with a 10% fee. How much do you receive?' },
  { label: 'recipe', prompt: 'A recipe for 4 servings uses 200 g of flour. How many grams for 6 servings?' },
  { label: 'calendar', prompt: 'What date is 10 days after 2026-01-15?' }]);
const journal = k.createShadowJournal();
journal.propose({ kind: 'live_fetch', target: 'data.sec.gov', payload: { method: 'GET', conditional: true } });
journal.propose({ kind: 'diff', target: 'app/arena-live-lane.html', payload: { section: 'keyless' } });
const out = { kind: 'arena_keyless_receipt', generated_at: new Date().toISOString(),
  prereg: 'docs/prereg-2026-12-31-keyless-plan.md',
  prereg_sha256: '60729d061da699ecdced74230c913ae90450d060c368a4b34df4d29a7e49f64d',
  fixtures_pinned_at: fx.pinned_at, fixtures_file: 'app/arena-keyless-fixtures.json',
  fixtures_file_sha256: fixturesSha256, fixture_sources: fx.sources,
  degraded_gate: 'circuit/http/fetch/schema failure => degraded, promotion_paused, stale cache never promotion-eligible; SAM not_configured excluded',
  drift: { rows: drift.rows, fake_pass: drift.fake_pass, ok: drift.ok },
  composition: comp,
  custody_ledger_audit: { checked: audit.checked, ok: audit.ok, findings: audit.findings,
    files: records.map(r => ({ name: r.name, sha256: r.sha256 })) },
  shadow_journal: { entries: journal.entries(), no_side_effects: journal.assertNoSideEffects() },
  excluded_key_gated: ['sam.gov api key', 'github oauth/write tokens', 'paid llm/search apis'],
  quarantine: true, live_write: false, public_claim: false,
  ceiling: 'Robustness of bounded checkers on pinned/drifted fixtures; not general intelligence, not live truth.' };
// NOTE: run AFTER arena-live-fetch.mjs — audit hashes must match the
// live receipt as written, or custody_ledger_audit goes stale.
writeFileSync(new URL('../app/arena-keyless-receipt.json', import.meta.url),
  JSON.stringify(k.redactReceipt(out), null, 2) + '\n');
console.log(JSON.stringify({ audit_checked: audit.checked, audit_ok: audit.ok,
  drift_rows: drift.rows.length, fake_pass: drift.fake_pass,
  composition: comp.verdict, shadow_no_side_effects: journal.assertNoSideEffects() }));
process.exit(audit.ok && drift.ok && comp.verdict === 'PASS' ? 0 : 1);
