// Arena Seasons + leaderboard tests (local draft, live_write=false).
// Prereg: docs/arena-seasons-prereg-2026-12-30.md
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const S = require('../app/arena-seasons.js');
const { buildDemo } = await import('./arena-seasons.mjs');

let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('FAIL', name)); };
const h = (l) => S.sha256('test:' + l);
const id = (l) => 'id_' + h('id:' + l).slice(0, 32);
let n = 0;
const ev = (over = {}) => Object.assign({
  event_id: 'ev-' + (++n), type: 'verified_pass', identity_id: id('a'),
  capability_id: 'cap-fractions', instance_hash: h('inst' + n),
  receipt_hash: h('rcpt' + n), tier: 'pilot', difficulty: 'medium',
  verdict: 'PASS', received_at: '2027-01-02T12:00:00.000Z',
}, over);
const openSeason = () => S.transition(S.createSeason({
  season_id: 'season-test', starts_at: '2027-01-01T00:00:00.000Z',
  ends_at: '2027-01-31T23:59:59.000Z', synthetic: true }), 'open');
const reasons = (r) => r.rejected.map(x => x.reason);

// --- lifecycle + frozen rules ---
{
  const s0 = S.createSeason({ season_id: 's1', starts_at: '2027-01-01T00:00:00.000Z',
    ends_at: '2027-01-31T00:00:00.000Z' });
  ok('draft flags', s0.status === 'draft' && s0.live_write === false &&
    s0.promotion_eligible === false && s0.capability_evidence === false);
  ok('illegal draft->closed', (() => { try { S.transition(s0, 'closed'); return false; } catch { return true; } })());
  ok('illegal draft->frozen', (() => { try { S.transition(s0, 'frozen', {}); return false; } catch { return true; } })());
  const s = openSeason();
  const tampered = JSON.parse(JSON.stringify(s)); tampered.rules.daily_cap = 99999;
  ok('rules tamper blocks scoring', (() => { try { S.scoreSeason(tampered, [], 'pilot'); return false; } catch (e) { return /rules_tampered/.test(e.message); } })());
  ok('rules tamper blocks intake', S.acceptEvent(tampered, 'pilot', ev()).accepted === false);
  ok('draft accepts nothing', S.acceptEvent(s0, 'pilot', ev()).accepted === false);
  ok('open accepts clean', S.acceptEvent(s, 'pilot', ev()).accepted === true);
  const closed = S.transition(s, 'closed');
  ok('closed accepts nothing', S.acceptEvent(closed, 'pilot', ev()).accepted === false);
  ok('freeze needs both boards', (() => { try { S.transition(closed, 'frozen', {}); return false; } catch { return true; } })());
}

// --- the wall: engagement never scores, never evidence ---
{
  const s = openSeason();
  const base = [ev(), ev({ identity_id: id('b'), difficulty: 'hard' })];
  const flood = S.ENGAGEMENT_TYPES.map((t, i) => ({
    event_id: 'eng-' + i, type: t, identity_id: id('b'),
    received_at: '2027-01-02T12:00:00.000Z' }));
  const clean = S.scoreSeason(s, base, 'pilot');
  const flooded = S.scoreSeason(s, [...base, ...flood], 'pilot');
  ok('engagement flood identical board hash', clean.board.board_hash === flooded.board.board_hash);
  ok('every engagement type rejected', flood.every(f =>
    flooded.rejected.some(r => r.event_id === f.event_id && r.reason === 'engagement_never_scores')));
  const smuggled = S.scoreSeason(s, [ev({ likes: 1000 })], 'pilot');
  ok('smuggled engagement field rejected', reasons(smuggled)[0].startsWith('field_not_allowlisted'));
  ok('smuggled scores nothing', smuggled.board.entries.length === 0);
  const sum = S.engagementSummary([...flood,
    { event_id: 'x', type: 'verified_pass', identity_id: id('a') }]);
  ok('engagement summary stamped', sum.capability_evidence === false &&
    sum.engagement_included_in_scoring === false && sum.promotion_eligible === false);
  ok('wall both directions: scoring type rejected from engagement',
    sum.rejected.length === 1 && sum.counts.like === 1);
  ok('board ceiling + flags', clean.board.ceiling === S.CEILING &&
    clean.board.engagement_included === false && clean.board.capability_evidence === false);
  ok('validateBoard clean', S.validateBoard(clean.board).length === 0);
  const noCeiling = JSON.parse(JSON.stringify(clean.board)); noCeiling.ceiling = 'best AI wins';
  ok('validateBoard rejects altered ceiling', S.validateBoard(noCeiling).includes('ceiling_missing_or_altered'));
  const withLikes = JSON.parse(JSON.stringify(clean.board)); withLikes.entries[0].likes = 5;
  ok('validateBoard rejects engagement field', S.validateBoard(withLikes).some(p => p.startsWith('engagement_field_on_board')));
  const promoted = JSON.parse(JSON.stringify(clean.board)); promoted.promotion_eligible = true;
  ok('validateBoard rejects promotion flag', S.validateBoard(promoted).includes('authority_flags_not_false'));
}

// --- anti-gaming ---
{
  const s = openSeason();
  const e1 = ev();
  ok('replay rejected', reasons(S.scoreSeason(s, [e1, e1], 'pilot')).includes('replay_duplicate_event_id'));
  const farm = ev({ instance_hash: e1.instance_hash });
  ok('instance farming rejected', reasons(S.scoreSeason(s, [e1, farm], 'pilot'))
    .includes('instance_farming_same_instance_once'));
  ok('no receipt no points', reasons(S.scoreSeason(s, [ev({ receipt_hash: 'trust-me' })], 'pilot'))
    .some(r => r.startsWith('receipt_hash_malformed')));
  ok('verdict mismatch rejected', reasons(S.scoreSeason(s, [ev({ verdict: 'FAIL' })], 'pilot'))
    .includes('verdict_type_mismatch'));
  ok('PII identity rejected', reasons(S.scoreSeason(s, [ev({ identity_id: 'jane@example.com' })], 'pilot'))
    .includes('identity_not_pseudonymous'));
  ok('outside window rejected', reasons(S.scoreSeason(s,
    [ev({ received_at: '2027-02-01T00:00:00.000Z' })], 'pilot')).includes('outside_season_window'));
  ok('backdating rejected', reasons(S.scoreSeason(s,
    [ev({ claimed_at: '2026-12-01T12:00:00.000Z' })], 'pilot'))
    .includes('claimed_received_skew_backdating_suspect'));
  ok('unknown type rejected', reasons(S.scoreSeason(s, [ev({ type: 'super_win' })], 'pilot'))
    .includes('type_not_allowlisted'));

  // volume farming: 50 hard passes same capability/day, capped + diminishing
  const many = Array.from({ length: 50 }, () => ev({ difficulty: 'hard' }));
  const farmed = S.scoreSeason(s, many, 'pilot').board.entries[0];
  ok('daily cap binds volume farming', farmed.score <= S.DEFAULT_RULES.daily_cap && farmed.passes === 50);
  // diminishing: 2nd same-capability pass worth less than 1st
  const two = S.scoreSeason(s, [ev(), ev()], 'pilot').board.entries[0];
  ok('diminishing returns', two.score < 2 * S.DEFAULT_RULES.weights.medium &&
    two.score > S.DEFAULT_RULES.weights.medium);
  // sybil spread: same instance, 5 identities -> decaying points
  const inst = h('shared-instance');
  const sybil = ['a', 'b', 'c', 'd', 'e'].map((w, i) => ev({
    identity_id: id(w), instance_hash: inst, difficulty: 'hard',
    received_at: '2027-01-02T12:0' + i + ':00.000Z' }));
  const sb = S.scoreSeason(s, sybil, 'pilot').board.entries;
  ok('sybil instance decay', sb[0].score === 9 && sb[4].score === 9 * 0.5 ** 4);
  // guess farming: fails subtract, floor 0, fails stay visible
  const guesser = S.scoreSeason(s, [
    ev({ identity_id: id('g') }),
    ...Array.from({ length: 5 }, () => ev({ identity_id: id('g'),
      type: 'verified_fail', verdict: 'FAIL' }))], 'pilot').board.entries[0];
  ok('fail penalty floors at 0, fails visible', guesser.score === 0 && guesser.fails === 5);
  // abstain farming: zero points, completion separate
  const abst = S.scoreSeason(s, Array.from({ length: 20 }, () =>
    ev({ identity_id: id('z'), type: 'abstain', verdict: 'ABSTAIN' })), 'pilot').board.entries[0];
  ok('abstains earn 0', abst.score === 0 && abst.abstains === 20 && abst.completion_rate === 0);
}

// --- tier separation + determinism + chain ---
{
  const s = openSeason();
  const mixed = [ev(), ev({ tier: 'promotion' })];
  const pilot = S.scoreSeason(s, mixed, 'pilot');
  ok('promotion receipt kept off pilot board',
    reasons(pilot).includes('tier_mismatch_boards_never_merge') && pilot.board.entries.length === 1);
  const promo = S.scoreSeason(s, mixed, 'promotion');
  ok('pilot receipt kept off promotion board', promo.board.entries.length === 1 &&
    promo.board.tier === 'promotion');
  const merged = JSON.parse(JSON.stringify(pilot.board)); merged.tier = 'all';
  ok('merged-tier board invalid', S.validateBoard(merged).includes('tier_unknown_or_merged'));

  const events = [ev({ identity_id: id('a') }), ev({ identity_id: id('b'), difficulty: 'hard' }),
    ev({ identity_id: id('a'), difficulty: 'easy' }),
    ev({ identity_id: id('b'), type: 'verified_fail', verdict: 'FAIL' })];
  const fwd = S.scoreSeason(s, events, 'pilot').board;
  const shuffled = S.scoreSeason(s, [...events].reverse(), 'pilot').board;
  ok('shuffle-invariant board', fwd.board_hash === shuffled.board_hash);
  ok('ranks sequential', fwd.entries.every((e, i) => e.rank === i + 1));

  const chained = S.chainEvents(events);
  ok('chain verifies', S.verifyChain(chained).ok === true);
  chained[1].difficulty = 'easy';
  ok('chain detects tamper', S.verifyChain(chained).ok === false);
}

// --- synthetic demo end to end ---
{
  const demo = buildDemo();
  ok('demo synthetic + frozen', demo.synthetic === true && demo.season.status === 'frozen' &&
    demo.season.frozen_board_hashes.pilot === demo.boards.pilot.board_hash);
  ok('demo boards valid', S.validateBoard(demo.boards.pilot).length === 0 &&
    S.validateBoard(demo.boards.promotion).length === 0);
  ok('demo gaming attempts rejected', demo.rejected.pilot.some(r => r.reason === 'engagement_never_scores') &&
    demo.rejected.pilot.some(r => r.reason === 'instance_farming_same_instance_once') &&
    demo.rejected.pilot.some(r => r.reason.startsWith('claimed_received_skew')));
  ok('demo deterministic', JSON.stringify(buildDemo()) === JSON.stringify(demo));
}

console.log(`arena-seasons: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
