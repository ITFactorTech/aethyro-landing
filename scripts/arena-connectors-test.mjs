// Verified Connectors Phase A tests (draft, live_write=false).
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const C = require('../app/arena-connectors.js');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL', n)); };

// manifests
ok('github example valid', C.validateManifest(C.EXAMPLES.github).ok);
ok('notion example valid', C.validateManifest(C.EXAMPLES.notion).ok);
ok('live manifest rejected', !C.validateManifest({ ...C.EXAMPLES.github, live: true }).ok);
ok('write without approval flag rejected', !C.validateManifest({ ...C.EXAMPLES.notion,
  actions: [{ action_id: 'x_write', class: 'write', input_schema: {}, output_schema: {}, checker_id: 'c' }] }).ok);
ok('duplicate action rejected', !C.validateManifest({ ...C.EXAMPLES.notion,
  actions: [C.EXAMPLES.notion.actions[0], C.EXAMPLES.notion.actions[0]] }).ok);
ok('unknown class rejected', !C.validateManifest({ ...C.EXAMPLES.notion,
  actions: [{ action_id: 'x_act', class: 'admin', input_schema: {}, output_schema: {}, checker_id: 'c' }] }).ok);
ok('manifest hash stable', C.manifestHash(C.EXAMPLES.github) === C.manifestHash(JSON.parse(JSON.stringify(C.EXAMPLES.github))));

// registry entries: pilot only, no laundering
const entries = C.registryEntries(C.EXAMPLES.github);
ok('registry entries per action', entries.length === 3);
ok('registry pilot/no-live/no-public', entries.every(e => e.evidence_tier === 'pilot'
  && e.live_write === false && e.promotion_state === 'none' && e.public_claim === false));

// governor
ok('read auto', C.govern({ class: 'read' }).decision === 'allow');
ok('write queues', C.govern({ class: 'write' }).decision === 'queue');
ok('write approved allows', C.govern({ class: 'write' }, { human_approved: true, approver: 'terry' }).decision === 'allow');
ok('write approved no approver queues', C.govern({ class: 'write' }, { human_approved: true }).decision === 'queue');
ok('spend gated even approved', C.govern({ class: 'spend' }, { human_approved: true, approver: 'terry' }).decision === 'deny');
ok('public gated even approved', C.govern({ class: 'public' }, { human_approved: true, approver: 'terry' }).decision === 'deny');
ok('unknown class deny', C.govern({ class: 'admin' }).decision === 'deny');
ok('missing action deny', C.govern(null).decision === 'deny');

// executor with mock handler
let calls = 0;
const conn = C.createConnector(C.EXAMPLES.github, (id, input) => { calls++; return { echo: id }; });
ok('read executes mock', conn.invoke('list_repos', {}).status === 'ok' && calls === 1);
ok('write queues, handler not called', conn.invoke('create_issue', { repo: 'a/b', title: 't' }).status === 'queued' && calls === 1);
ok('write approved executes', conn.invoke('create_issue', { repo: 'a/b', title: 't' }, { human_approved: true, approver: 'terry' }).status === 'ok' && calls === 2);
ok('public denied, handler not called', conn.invoke('publish_release', {}, { human_approved: true, approver: 'terry' }).status === 'denied' && calls === 2);
ok('unknown action denied', conn.invoke('delete_repo', {}).status === 'denied' && calls === 2);

// quarantine screening: secret/PII payloads rejected, never stored raw
const secret = conn.invoke('list_repos', { note: 'key sk-1234567890abcdefghijklmnopqrstuv' });
ok('secret payload denied', secret.status === 'denied' && secret.reason === 'quarantine_screen' && calls === 2);
const pii = conn.invoke('list_repos', { note: 'mail jane.doe@example.com' });
ok('pii payload denied', pii.status === 'denied');
ok('ledger has no raw secret/pii', !JSON.stringify(conn.ledger.entries()).includes('sk-1234')
  && !JSON.stringify(conn.ledger.entries()).includes('jane.doe'));

// output screening
const badOut = C.createConnector(C.EXAMPLES.notion, () => ({ note: 'ssn 123-45-6789' }));
ok('bad output denied', badOut.invoke('search_pages', {}).status === 'denied');

// ledger chain + tamper
ok('ledger verifies', conn.ledger.verify().ok === true);
conn.ledger._entriesForTest()[0].event.decision = 'tampered';
ok('ledger tamper detected', conn.ledger.verify().ok === false);

console.log(`arena-connectors: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
