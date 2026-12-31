// Arena Seasons synthetic demo builder (local draft, live_write=false).
// Prereg: docs/arena-seasons-prereg-2026-12-30.md
// ALL data here is synthetic fixture data — no real participants, no real
// scoring, no public claim. `--check` verifies app/arena-seasons.json is
// byte-identical to a fresh deterministic rebuild.
import { createRequire } from 'module';
import { readFileSync, writeFileSync } from 'fs';
const require = createRequire(import.meta.url);
const S = require('../app/arena-seasons.js');

const h = (label) => S.sha256('arena-seasons-synthetic:' + label);
const id = (label) => 'id_' + h('identity:' + label).slice(0, 32);

export function buildDemo() {
  let season = S.createSeason({
    season_id: 'season-synthetic-001',
    starts_at: '2027-01-01T00:00:00.000Z',
    ends_at: '2027-01-31T23:59:59.000Z',
    synthetic: true,
  });
  season = S.transition(season, 'open');
  const ev = (n, type, who, cap, diff, day, tier = 'pilot') => ({
    event_id: 'syn-ev-' + n, type, identity_id: id(who), capability_id: cap,
    instance_hash: h('instance:' + n), receipt_hash: h('receipt:' + n),
    tier, difficulty: diff,
    verdict: { verified_pass: 'PASS', verified_fail: 'FAIL', abstain: 'ABSTAIN' }[type],
    received_at: '2027-01-' + day + 'T12:00:00.000Z',
  });
  const events = [
    ev(1, 'verified_pass', 'alpha', 'cap-fractions', 'medium', '02'),
    ev(2, 'verified_pass', 'alpha', 'cap-fractions', 'medium', '02'),
    ev(3, 'verified_pass', 'beta', 'cap-fractions', 'hard', '03'),
    ev(4, 'verified_fail', 'beta', 'cap-geometry', 'hard', '03'),
    ev(5, 'abstain', 'gamma', 'cap-geometry', 'easy', '04'),
    ev(6, 'verified_pass', 'gamma', 'cap-geometry', 'easy', '04'),
    ev(7, 'verified_pass', 'alpha', 'cap-promo-demo', 'hard', '05', 'promotion'),
    // Gaming attempts, kept visible as rejected receipts:
    { ...ev(8, 'verified_pass', 'alpha', 'cap-fractions', 'medium', '02'),
      instance_hash: h('instance:1') },                       // instance farming
    { event_id: 'syn-ev-9', type: 'like', identity_id: id('beta'),
      received_at: '2027-01-03T12:00:00.000Z' },              // engagement injection
    { ...ev(10, 'verified_pass', 'beta', 'cap-fractions', 'hard', '03'),
      claimed_at: '2026-12-01T12:00:00.000Z' },               // backdating
  ];
  const engagement = [
    { event_id: 'syn-eng-1', type: 'view', identity_id: id('alpha') },
    { event_id: 'syn-eng-2', type: 'like', identity_id: id('beta') },
    { event_id: 'syn-eng-3', type: 'streak', identity_id: id('gamma') },
  ];
  const pilot = S.scoreSeason(season, events, 'pilot');
  const promotion = S.scoreSeason(season, events, 'promotion');
  season = S.transition(season, 'closed');
  season = S.transition(season, 'frozen', { pilot: pilot.board, promotion: promotion.board });
  return {
    synthetic: true,
    notice: 'SYNTHETIC FIXTURE — local draft only, no real participants, ' +
      'no public claim, no promotion. ' + S.CEILING,
    season,
    boards: { pilot: pilot.board, promotion: promotion.board },
    rejected: { pilot: pilot.rejected, promotion: promotion.rejected },
    engagement_summary: S.engagementSummary(engagement),
    event_chain_head: S.verifyChain(S.chainEvents(events)).head,
  };
}

const out = new URL('../app/arena-seasons.json', import.meta.url);
const rendered = JSON.stringify(buildDemo(), null, 2) + '\n';
if (process.argv.includes('--check')) {
  const current = readFileSync(out, 'utf8');
  if (current !== rendered) { console.error('FAIL arena-seasons.json stale'); process.exit(1); }
  console.log('OK arena-seasons.json deterministic rebuild identical');
} else if (import.meta.url === 'file://' + process.argv[1]) {
  writeFileSync(out, rendered);
  console.log('wrote app/arena-seasons.json (synthetic)');
}
