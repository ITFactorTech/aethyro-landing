// Aethyro Arena Proof Card — deterministic, honest-tier rendering of one
// Capability Ledger record (local draft, no live write, NOT public).
// Prereg: prereg-2026-12-29-arena-proof-card-cap11-logarithms.md Arm A.
// Design: aethyro-arena-proof-card-design-2026-12-29.md
// Rules: tier label derives from the record, never the outcome; the word
// VERIFIED never appears unqualified (promotion tier may state the
// qualified reveal_verified custody fact, nothing broader); failures/
// defects are rendered, not hidden; incomplete/invalid records fail
// closed and refuse the claim. A card adds no claim the record lacks.
// Promo1 extension prereg: prereg-2026-12-30-arena-promo1-proof-card.md
// (custody story, superseded-commitment + execution-defect disclosures,
// fail-closed promotion custody gates; pilot models unchanged).
(function (root) {
  'use strict';

  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ':' + canonical(v[k]);
    }).join(',') + '}';
  }
  function sha256(str) {
    try {
      var c = (typeof require !== 'undefined') && require('crypto');
      if (c) return c.createHash('sha256').update(str, 'utf8').digest('hex');
    } catch (e) { /* fall through */ }
    var h = 2166136261; // browser fallback, labelled by length
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'fnv1a32-' + ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function ev(record, type) {
    var list = (record && record.events) || [];
    for (var i = 0; i < list.length; i++) if (list[i].type === type) return list[i];
    return null;
  }
  function counts(p) {
    if (!p) return null;
    return { n: p.n, fully_completed: p.fully_completed, correct_pass: p.correct_pass,
      wrong_pass: p.wrong_pass, abstained: p.abstained };
  }

  // Build the card model. Pure projection of the record; fail-closed.
  function model(record) {
    var problems = [];
    if (!record || typeof record !== 'object') problems.push('record_missing');
    var state = (record && record.state) || null;
    var chain = (record && record.chain) || null;
    var rec = ev(record, 'CAPABILITY_CANDIDATE_RECORDED');
    var base = ev(record, 'BASELINE_EVALUATED');
    var cand = ev(record, 'CANDIDATE_EVALUATED');
    var out = ev(record, 'CAPABILITY_OUTCOME_ASSIGNED');
    if (!state) problems.push('state_missing');
    if (!chain || chain.ok !== true) problems.push('chain_not_ok');
    if (!rec) problems.push('candidate_event_missing');
    if (!base) problems.push('baseline_event_missing');
    if (!cand) problems.push('candidate_evaluation_missing');
    if (!out) problems.push('outcome_event_missing');
    var tier = (out && out.payload && out.payload.tier) ||
               (rec && rec.payload && rec.payload.tier) || null;
    if (!tier) problems.push('tier_missing');
    var outcome = (out && out.payload && out.payload.outcome) || null;
    if (!outcome) problems.push('outcome_missing');

    // Custody projection (only when the record carries it, so pilot
    // models/hashes are unchanged). Never project a seed value.
    var rp = (rec && rec.payload) || {};
    var bp = (base && base.payload) || {};
    var cp0 = (cand && cand.payload) || {};
    var custody = null;
    if (rp.custody || bp.custody || cp0.custody) {
      var rc = rp.custody || {}, bc = bp.custody || {}, cc = cp0.custody || {};
      custody = {
        option: rc.option || bc.option || cc.option || null,
        context: rc.context || bc.context || cc.context || null,
        seed_commitment: rc.seed_commitment || null,
        commitment_received: rc.commitment_received || null,
        seed_seen_by_mira: (bc.seed_seen_by_mira != null ? bc.seed_seen_by_mira
          : (cc.seed_seen_by_mira != null ? cc.seed_seen_by_mira : rc.seed_seen_by_mira)),
        reveal_verified: bc.reveal_verified === true && cc.reveal_verified === true,
        scoring_run: bc.scoring_run === true && cc.scoring_run === true,
        scoring_run_locally_by: bc.scoring_run_locally_by || cc.scoring_run_locally_by || null,
        scoring_timestamp: bc.scoring_timestamp || cc.scoring_timestamp || null,
        commitments_match: !!rc.seed_commitment &&
          rc.seed_commitment === bc.seed_commitment &&
          rc.seed_commitment === cc.seed_commitment
      };
    }
    // Promotion tier is a custody claim: fail closed without it.
    if (tier === 'promotion') {
      if (!custody) problems.push('promotion_custody_missing');
      else {
        if (!custody.commitments_match) problems.push('promotion_commitment_mismatch');
        if (!custody.reveal_verified) problems.push('promotion_reveal_not_verified');
        if (custody.seed_seen_by_mira !== false) problems.push('promotion_seed_seen_by_mira');
        if (!custody.scoring_run) problems.push('promotion_scoring_not_run');
      }
      if (!(out && out.payload && out.payload.ceiling)) problems.push('promotion_ceiling_missing');
    }

    var valid = problems.length === 0;
    var tierLabel, claimAllowed = valid;
    if (!valid) tierLabel = 'INCOMPLETE / INVALID RECORD — no claim';
    else if (tier === 'pilot') tierLabel = 'PILOT TIER — not promotion-tier, not a public claim';
    else if (tier === 'promotion') tierLabel = 'PROMOTION TIER — Terry-held seed custody, reveal_verified against pre-scoring commitment; not public, promotion: ' +
      ((state && state.promotion_state) || 'none');
    else { tierLabel = 'UNVERIFIED TIER — no claim'; claimAllowed = false; }

    var cp = cp0;
    var disclosures = [];
    if (cp.iteration1_fail) disclosures.push({ kind: 'iteration1_fail', detail: cp.iteration1_fail });
    if (cp.generator_defect) disclosures.push({ kind: 'generator_defect', detail: cp.generator_defect });
    if (rp.supersedes) disclosures.push({ kind: 'lost_seed_commitment_superseded', detail: rp.supersedes });
    // Execution defects, deduplicated across events with occurrence count.
    var execSeen = {};
    ((record && record.events) || []).forEach(function (e) {
      var ex = e && e.payload && e.payload.execution;
      if (!ex) return;
      Object.keys(ex).forEach(function (k) {
        var key = k + '\n' + ex[k];
        if (execSeen[key]) execSeen[key].occurrences++;
        else {
          var d = { kind: k, detail: ex[k], occurrences: 1 };
          execSeen[key] = d; disclosures.push(d);
        }
      });
    });

    var m = {
      card_version: 1,
      capability_id: (record && record.record) || (state && state.capability_id) || null,
      valid: valid,
      problems: problems,
      tier: tier,
      tier_label: tierLabel,
      claim_allowed: claimAllowed,
      outcome: claimAllowed ? outcome : null,
      baseline: base ? { determination: base.payload.determination, counts: counts(base.payload),
        system: base.payload.system || null, seed_hash: base.payload.seed_hash || null } : null,
      candidate: cand ? { determination: cp.determination, counts: counts(cp),
        seed_hash: cp.seed_hash || null,
        transfer: cp.transfer || null,
        retention_immediate: cp.retention_immediate || null } : null,
      retention_status: state ? state.retention_status : null,
      retention_note: state && state.retention_status === 'pending'
        ? 'retention pending — 24h/7d/30d wall-clock checkpoints not yet due; not passed, not faked'
        : null,
      promotion_state: state ? state.promotion_state : null,
      mechanism: rec && rec.payload ? rec.payload.mechanism || null : null,
      threshold_ref: rec && rec.payload ? rec.payload.threshold_ref || null : null,
      ceiling: out && out.payload ? out.payload.ceiling || null : null,
      disclosures: disclosures,
      negative_control_rejected: !!(record && record.negative_control_rejected),
      ledger: {
        events: record && record.events ? record.events.length : 0,
        head_hash: record && record.events && record.events.length
          ? record.events[record.events.length - 1].entry_hash : null,
        chain_ok: !!(chain && chain.ok === true),
        chain_note: 'ledger chain integrity: ' + (chain && chain.ok === true ? 'OK' : 'NOT OK') +
          ' (hash chain only — integrity, not secrecy, not promotion)'
      },
      live_write: false
    };
    if (custody) m.custody = custody;
    if (m.baseline && bp.set_hash) m.baseline.set_hash = bp.set_hash;
    if (m.baseline && bp.components) m.baseline.components = bp.components;
    if (m.candidate && cp.set_hash) m.candidate.set_hash = cp.set_hash;
    if (m.candidate && cp.components) m.candidate.components = cp.components;
    m.card_hash = sha256(canonical(m));
    return m;
  }

  function line(label, value) {
    return value == null || value === '' ? '' :
      '<div class="pc-row"><span class="pc-k">' + esc(label) + '</span>' +
      '<span class="pc-v">' + esc(value) + '</span></div>';
  }
  function countsText(c) {
    if (!c) return null;
    return c.fully_completed + '/' + c.n + ' fully completed, wrong-PASS ' +
      c.wrong_pass + ', abstained ' + c.abstained;
  }

  function renderHtml(record) {
    var m = model(record);
    var h = '<article class="proof-card" data-capability="' + esc(m.capability_id) +
      '" data-tier="' + esc(m.tier || 'unknown') + '">';
    h += '<header><div class="pc-tier">' + esc(m.tier_label) + '</div>';
    h += '<h2>' + esc(m.capability_id || 'unknown capability') + '</h2>';
    h += '<div class="pc-outcome">' + (m.claim_allowed
      ? 'Outcome: ' + esc(m.outcome) + ' (' + esc(m.tier) + ' tier)'
      : 'No capability claim — record does not support one') + '</div></header>';
    if (!m.valid) h += line('Problems', m.problems.join(', '));
    if (m.baseline) {
      h += line('Baseline', m.baseline.determination + ' — ' + countsText(m.baseline.counts));
      h += line('Baseline system', m.baseline.system);
    }
    if (m.candidate) {
      h += line('Candidate', m.candidate.determination + ' — ' + countsText(m.candidate.counts));
      if (m.candidate.transfer) {
        h += line('Transfer ' + (m.candidate.transfer.form || ''),
          m.candidate.transfer.fully_completed + '/' + m.candidate.transfer.n +
          ', wrong-PASS ' + m.candidate.transfer.wrong_pass +
          (m.candidate.transfer.note ? ' (' + m.candidate.transfer.note + ')' : ''));
      }
      if (m.candidate.retention_immediate) {
        h += line('Retention (immediate)',
          m.candidate.retention_immediate.fully_completed + '/' +
          m.candidate.retention_immediate.n + ', wrong-PASS ' +
          m.candidate.retention_immediate.wrong_pass +
          (m.candidate.retention_immediate.note
            ? ' (' + m.candidate.retention_immediate.note + ')' : ''));
      }
    }
    if (m.baseline && m.baseline.set_hash) h += line('Baseline set hash', m.baseline.set_hash);
    if (m.baseline && m.baseline.components) h += line('Baseline components', m.baseline.components);
    if (m.candidate && m.candidate.set_hash) h += line('Candidate set hash', m.candidate.set_hash);
    if (m.candidate && m.candidate.components) h += line('Candidate components', m.candidate.components);
    if (m.custody) {
      h += line('Custody', m.custody.option + ' — seed held by Terry, never seen by Mira' +
        ' (seed_seen_by_mira=' + m.custody.seed_seen_by_mira + ')');
      h += line('Custody context', m.custody.context);
      h += line('Seed commitment (pre-scoring)', m.custody.seed_commitment);
      h += line('Commitment received', m.custody.commitment_received);
      h += line('Scoring', 'run locally by ' + m.custody.scoring_run_locally_by +
        ' at ' + m.custody.scoring_timestamp + '; counts/set hashes only returned');
      h += line('reveal_verified', String(m.custody.reveal_verified) +
        ' — seed reveal checked against the pre-scoring commitment above; ' +
        'this qualifies the custody of the sets, nothing broader');
    }
    h += line('Retention status', m.retention_status);
    h += line('Retention note', m.retention_note);
    h += line('Promotion', m.promotion_state);
    m.disclosures.forEach(function (d) {
      h += line('Disclosure: ' + d.kind + (d.occurrences > 1
        ? ' (recorded in ' + d.occurrences + ' ledger events)' : ''),
        typeof d.detail === 'string' ? d.detail : canonical(d.detail));
    });
    h += line('Mechanism', m.mechanism);
    h += line('Threshold', m.threshold_ref);
    h += line('Ceiling', m.ceiling);
    h += line('Ledger', m.ledger.events + ' events, head ' + (m.ledger.head_hash || 'none'));
    h += line('Chain', m.ledger.chain_note);
    h += line('Promotion-without-approval negative control',
      m.negative_control_rejected ? 'rejected and audit-streamed' : 'not recorded');
    h += '<footer>Proof Card v' + m.card_version + ' · card hash ' + esc(m.card_hash) +
      ' · local draft, not public · live_write=false</footer>';
    h += '</article>';
    return h;
  }

  function renderText(record) {
    var m = model(record);
    var lines = ['[' + m.tier_label + ']',
      String(m.capability_id || 'unknown capability'),
      m.claim_allowed ? 'Outcome: ' + m.outcome + ' (' + m.tier + ' tier)'
                      : 'No capability claim — record does not support one'];
    if (!m.valid) lines.push('Problems: ' + m.problems.join(', '));
    if (m.baseline) lines.push('Baseline: ' + m.baseline.determination + ' — ' + countsText(m.baseline.counts));
    if (m.candidate) lines.push('Candidate: ' + m.candidate.determination + ' — ' + countsText(m.candidate.counts));
    if (m.candidate && m.candidate.transfer)
      lines.push('Transfer: ' + m.candidate.transfer.fully_completed + '/' + m.candidate.transfer.n +
        ', wrong-PASS ' + m.candidate.transfer.wrong_pass);
    if (m.candidate && m.candidate.retention_immediate)
      lines.push('Retention (immediate): ' + m.candidate.retention_immediate.fully_completed + '/' +
        m.candidate.retention_immediate.n + ', wrong-PASS ' + m.candidate.retention_immediate.wrong_pass);
    if (m.custody) {
      lines.push('Custody: ' + m.custody.option + ', seed_seen_by_mira=' + m.custody.seed_seen_by_mira +
        ', commitment ' + m.custody.seed_commitment + ' received ' + m.custody.commitment_received);
      lines.push('Scoring: run locally by ' + m.custody.scoring_run_locally_by + ' at ' +
        m.custody.scoring_timestamp + '; reveal_verified=' + m.custody.reveal_verified +
        ' (seed reveal checked against the pre-scoring commitment; custody only, nothing broader)');
    }
    lines.push('Retention: ' + m.retention_status + (m.retention_note ? ' — ' + m.retention_note : ''));
    lines.push('Promotion: ' + m.promotion_state);
    m.disclosures.forEach(function (d) {
      lines.push('Disclosure ' + d.kind + (d.occurrences > 1
        ? ' (recorded in ' + d.occurrences + ' ledger events)' : '') + ': ' +
        (typeof d.detail === 'string' ? d.detail : canonical(d.detail)));
    });
    if (m.ceiling) lines.push('Ceiling: ' + m.ceiling);
    lines.push(m.ledger.chain_note);
    lines.push('Card hash: ' + m.card_hash + ' · local draft, not public');
    return lines.join('\n');
  }

  var api = { model: model, renderHtml: renderHtml, renderText: renderText,
    escapeHtml: esc, live_write: false, card_version: 1 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaProofCard = api;
})(typeof window !== 'undefined' ? window : globalThis);
