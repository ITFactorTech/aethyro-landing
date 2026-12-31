// Connector Catalog Registry tests (draft, live_write=false). Prereg G1-G8.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const K = require('../app/arena-connectors-catalog.js');
const A = require('../app/arena-connectors.js');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL', n)); };
const required = ['slack','discord','teams','gmail','outlook','calendar','drive','dropbox',
  'gitlab','vercel','supabase','figma','canva','linkedin','x_social','youtube','stripe','shopify',
  'hubspot','airtable','wsl','powershell','ssh','github','notion'];
ok('G1 catalog validates', K.validateCatalog().ok);
ok('required connectors present', required.every(id => K.BY_ID[id]));
ok('catalog size >=35', K.CATALOG.length >= 35);
ok('all live=false per_user', K.CATALOG.every(m => m.live === false && m.per_user === true && m.live_write === false));
ok('categories cover work/build/design/social/business/knowledge/terminals',
  ['work','build','design','social','business','knowledge','terminals'].every(c => K.categories()[c] > 0));
// G2 scopes
ok('G2 read scopes allowlisted', K.CATALOG.every(m => K.validateScopes(m.connector_id, m.read_scopes).ok));
ok('G2 write scope rejected', !K.validateScopes('slack', ['chat:write']).ok);
ok('G2 unknown connector fail-closed', !K.validateScopes('nope', ['read']).ok);
ok('G2 empty scopes rejected', !K.validateScopes('figma', []).ok);
ok('G2 gated actions null scope', K.CATALOG.every(m => m.actions.filter(a => a.class !== 'read').every(a => a.scope === null && a.requires_approval === true)));
// G3 registry
const entries = K.registryEntriesAll();
ok('G3 entries pilot/no-live/no-public', entries.every(e => e.evidence_tier === 'pilot' && e.live_write === false && e.promotion_state === 'none' && e.public_claim === false));
ok('G3 capability ids unique', new Set(entries.map(e => e.capability_id)).size === entries.length);
ok('G3 manifest hash bound', entries.every(e => /^[0-9a-f]{64}$/.test(e.manifest_hash)));
// G4 governor across categories, handler not called on queue/deny
for (const [id, readAct, gatedAct] of [['slack','list_channels','post_message'],
    ['stripe','list_charges','create_refund'], ['linkedin','whoami','publish_post'],
    ['wsl','list_distros','exec_command'], ['figma','read_file','post_comment']]) {
  let calls = 0;
  const c = K.createCatalogConnector(id, () => { calls++; return { ok: 1 }; });
  ok(`G4 ${id} read ok`, c.invoke(readAct, {}).status === 'ok' && calls === 1);
  const r = c.invoke(gatedAct, {}, { human_approved: true, approver: 'terry' });
  const gated = K.BY_ID[id].actions.find(a => a.action_id === gatedAct);
  if (gated.class === 'write') ok(`G4 ${id} write approved allows`, r.status === 'ok');
  else ok(`G4 ${id} ${gated.class} deny even approved, handler untouched`, r.status === 'denied' && calls === 1);
  let calls2 = 0;
  const c2 = K.createCatalogConnector(id, () => { calls2++; return {}; });
  const r2 = c2.invoke(gatedAct, {});
  ok(`G4 ${id} gated no-approval not executed`, r2.status !== 'ok' && calls2 === 0);
}
// G5 quarantine
let calls = 0;
const slack = K.createCatalogConnector('slack', () => { calls++; return {}; });
const secret = slack.invoke('list_channels', { note: 'api_key=sk-1234567890abcdefghij' });
ok('G5 secret payload denied handler untouched', secret.status === 'denied' && calls === 0);
// G6 ledger
const ledger = A.createLedger();
const c3 = K.createCatalogConnector('gmail', () => ({ n: 1 }), ledger);
c3.invoke('search_mail', { q: 'invoice' });
ok('G6 ledger verifies', ledger.verify().ok);
ok('G6 ledger hashes only', !JSON.stringify(ledger.entries()).includes('invoice'));
ledger._entriesForTest()[0].event.decision = 'tampered';
ok('G6 tamper detected', !ledger.verify().ok);
// G7 terminals
for (const id of ['wsl','powershell','ssh']) {
  const exec = K.BY_ID[id].actions.find(a => a.action_id === 'exec_command');
  ok(`G7 ${id} exec write+approval`, exec.class === 'write' && exec.requires_approval === true);
  ok(`G7 ${id} sandbox/pairing note`, /sandbox|paired/.test(K.BY_ID[id].note));
}
// G8 search
ok('G8 search slack', K.search('slack').includes('slack'));
ok('G8 filter terminals', K.search('', 'terminals').every(id => K.BY_ID[id].category === 'terminals') && K.search('', 'terminals').length >= 4);
ok('G8 unknown search empty', K.search('zzzznope').length === 0);
let threw = false; try { K.createCatalogConnector('nope', () => {}); } catch { threw = true; }
ok('G8 unknown connector throws fail-closed', threw);
console.log(`catalog tests: ${pass} pass, ${fail} fail, connectors=${K.CATALOG.length}, entries=${entries.length}`);
process.exit(fail ? 1 : 0);
