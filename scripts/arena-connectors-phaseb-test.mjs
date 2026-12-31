import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const A = require('../app/arena-connectors.js');
const B = require('../app/arena-connectors-phaseb.js');
let pass = 0, fail = 0;
const t = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };

const ledger = A.createLedger();
const vault = B.createVault('mock-master-key-for-tests-only-0123456789');
const oauth = B.createOAuthFlow(vault, ledger);
const handler = (id) => id === 'list_repos' ? [{ name: 'repo-a' }] : { ok: true };
const gh = B.createUserConnector('github', vault, handler, ledger);

// G3 scopes
t('read scope ok', B.validateScopes('github', ['read:user']).ok);
t('write scope rejected', !B.validateScopes('github', ['repo']).ok);
t('notion write scope rejected', !B.validateScopes('notion', ['update_content']).ok);
t('empty scopes rejected', !B.validateScopes('github', []).ok);
t('unknown provider rejected', !B.validateScopes('gitlab', ['read']).ok);

// G2+G1 connect user A and B with distinct mock tokens
const a1 = oauth.begin('user-a', 'github', ['read:user', 'repo:status']);
t('begin ok', a1.ok && a1.state && a1.code_verifier);
t('complete A', oauth.complete(a1.state, 'user-a', 'github', a1.code_verifier, 'mock-token-A', ['read:user', 'repo:status']).ok);
const b1 = oauth.begin('user-b', 'github', ['read:user']);
t('complete B', oauth.complete(b1.state, 'user-b', 'github', b1.code_verifier, 'mock-token-B', ['read:user']).ok);
t('A token decrypts for A', vault.decryptFor('user-a', 'github') === 'mock-token-A');
t('B token decrypts for B', vault.decryptFor('user-b', 'github') === 'mock-token-B');
t('A record holds no plaintext', !JSON.stringify(vault._recordsForTest()['user-a|github']).includes('mock-token-A'));
t('unknown user no token', vault.decryptFor('user-c', 'github') === null);
// Cross-user: swap ciphertext A->B record must fail GCM/AAD
const recs = vault._recordsForTest();
const savedB = { ...recs['user-b|github'] };
Object.assign(recs['user-b|github'], { iv: recs['user-a|github'].iv, tag: recs['user-a|github'].tag, ciphertext: recs['user-a|github'].ciphertext });
t('cross-user ciphertext transplant fails', vault.decryptFor('user-b', 'github') === null);
Object.assign(recs['user-b|github'], savedB);

// G2 replay / binding / PKCE / escalation / expiry
t('state replay denied', !oauth.complete(a1.state, 'user-a', 'github', a1.code_verifier, 'x', ['read:user']).ok);
const a2 = oauth.begin('user-a', 'github', ['read:user']);
t('binding mismatch denied', !oauth.complete(a2.state, 'user-b', 'github', a2.code_verifier, 'x', ['read:user']).ok);
const a3 = oauth.begin('user-a', 'github', ['read:user']);
t('pkce mismatch denied', !oauth.complete(a3.state, 'user-a', 'github', 'wrong-verifier', 'x', ['read:user']).ok);
const a4 = oauth.begin('user-a', 'github', ['read:user']);
t('scope escalation denied', !oauth.complete(a4.state, 'user-a', 'github', a4.code_verifier, 'x', ['read:user', 'repo']).ok);
const a5 = oauth.begin('user-a', 'github', ['read:user'], { ttl_ms: -1 });
t('expired state denied', !oauth.complete(a5.state, 'user-a', 'github', a5.code_verifier, 'x', ['read:user']).ok);

// G5 invoke integration
t('read auto for connected A', gh.invoke('user-a', 'list_repos', {}).status === 'ok');
t('read denied unconnected C', gh.invoke('user-c', 'list_repos', {}).status === 'denied');
t('write queued', gh.invoke('user-a', 'create_issue', { title: 'x' }).status === 'queued');
t('secret payload screened', gh.invoke('user-a', 'list_repos', { note: 'ghp_1234567890abcdefghij1234567890abcd' }).status === 'denied');

// G4 disconnect/revoke
t('disconnect A ok', gh.disconnect('user-a').ok);
t('A status revoked', vault.status('user-a', 'github').status === 'revoked');
t('A token wiped', vault.decryptFor('user-a', 'github') === null && recs['user-a|github'].ciphertext === '');
t('invoke after revoke denied', gh.invoke('user-a', 'list_repos', {}).status === 'denied');
t('B unaffected by A revoke', gh.invoke('user-b', 'list_repos', {}).status === 'ok');

// G5/G6 ledger hash-only, tamper, live flags
const led = JSON.stringify(ledger.entries());
t('ledger no raw token', !led.includes('mock-token'));
t('ledger verify ok', ledger.verify().ok);
ledger._entriesForTest()[0].event.decision = 'tampered';
t('ledger tamper detected', !ledger.verify().ok);
t('live flags false', B.live_write === false && gh.live_write === false && vault.live_write === false);
t('providers live false', Object.values(B.PROVIDERS).every(p => p.live === false));

console.log(`phaseb ${pass}/${pass + fail} PASS`);
process.exit(fail ? 1 : 0);
