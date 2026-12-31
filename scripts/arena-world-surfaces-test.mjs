// Tests — Living World Surfaces + Terminal Dock Sandbox draft.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const S = require(join(root, 'app/arena-world-surfaces.js'));
const world = JSON.parse(readFileSync(join(root, 'app/arena-living-world.json'), 'utf8'));
let pass = 0, fail = 0;
const t = (n, c, x = '') => { if (c) pass++; else { fail++; console.log('FAIL', n, x); } };
const clone = (x) => JSON.parse(JSON.stringify(x));
const base = S.buildModel(world.summary);
const rehash = (m) => { m.model_hash = S.modelHash(m); return m; };
const rejected = (n, mutate, part) => {
  const r = S.validateModel(rehash(mutate(clone(base))), world.summary);
  t(n, !r.valid && r.problems.some((p) => p.includes(part)), JSON.stringify(r.problems));
};

t('model validates vs summary', S.validateModel(base, world.summary).valid);
t('8 surfaces exact order', base.surfaces.map((s) => s.city_id).join(',') ===
  'chat-port,forge,relay,memory-vault,arena,agent-village,connector-docks,terminal-dock');
t('counts fidelity 51/39/204', base.counts.buildings === 51 &&
  base.counts.docks === 39 && base.counts.ledger_events === 204 &&
  base.counts.docks_connected === 0);
t('flags closed', !base.public_claim && !base.live_write && !base.simulated &&
  base.promotion === 'none' && base.feed === 'none');
t('all draft not wired, no private text', base.surfaces.every((s) =>
  s.status === 'draft_not_wired' && !s.live && !s.private_text_visible));
t('deterministic', S.buildModel(world.summary).model_hash === base.model_hash);
rejected('live flag rejected', (m) => (m.live_write = true, m), 'flags_not_closed');
rejected('surface live rejected', (m) => (m.surfaces[0].live = true, m), 'surface_live');
rejected('private text rejected', (m) => (m.surfaces[3].private_text_visible = true, m), 'private_text_visible');
rejected('fake count rejected', (m) => (m.counts.buildings = 999, m), 'counts_fidelity');
rejected('connected dock rejected', (m) => (m.counts.docks_connected = 5, m), 'counts_closed');
rejected('terminal live rejected', (m) => (m.terminal.live = true, m), 'terminal_not_sandbox');
rejected('signal rewrite rejected', (m) => (m.surfaces[0].signal = 'full chat text', m), 'surface_field_changed');
rejected('surface dropped rejected', (m) => (m.surfaces.pop(), m), 'surface_set_mismatch');

// Terminal classifier
const req = (argv, extra = {}) => Object.assign(
  { connector_id: 'wsl', argv, cwd: '/workspace/proj', jail_root: '/workspace' }, extra);
const dec = (argv, extra) => S.classifyTerminal(req(argv, extra)).decision;
t('read ls auto sandbox', dec(['ls']) === 'allow_sandbox_read');
t('git status auto sandbox', dec(['git', 'status']) === 'allow_sandbox_read');
t('cat in jail auto', dec(['cat', 'README.md']) === 'allow_sandbox_read');
t('cat escape denied', dec(['cat', '../secret']) === 'deny');
t('cat absolute denied', dec(['cat', '/etc/passwd']) === 'deny');
t('write queues', dec(['mkdir', 'x']) === 'queue_approval');
t('unknown queues', dec(['frobnicate']) === 'queue_approval');
t('approved write allowed sandbox', dec(['mkdir', 'x'], { approved_by: 'terry' }) === 'allow_sandbox_write_approved');
t('sudo denied even approved', dec(['sudo', 'ls'], { approved_by: 'terry' }) === 'deny');
t('curl denied even approved', dec(['curl', 'https://x'], { approved_by: 'terry' }) === 'deny');
t('git push denied even approved', dec(['git', 'push'], { approved_by: 'terry' }) === 'deny');
t('rm -rf denied', dec(['rm', '-rf', '/'], { approved_by: 'terry' }) === 'deny');
t('credential path denied', dec(['cat', '.ssh/id_rsa']) === 'deny');
t('env file denied', dec(['cat', '.env']) === 'deny');
t('shell string rejected', S.classifyTerminal(req('ls; rm -rf /')).decision === 'deny');
t('jail escape denied', dec(['ls'], { cwd: '/etc' }) === 'deny');
t('dotdot cwd denied', dec(['ls'], { cwd: '/workspace/../etc' }) === 'deny');
t('network flag denied', dec(['ls'], { network: true }) === 'deny');
t('secret env denied', dec(['ls'], { env_keys: ['API_KEY'] }) === 'deny');
t('timeout cap denied', dec(['ls'], { timeout_ms: 99999 }) === 'deny');
t('output cap denied', dec(['ls'], { output_bytes: 999999 }) === 'deny');
t('unknown connector denied', S.classifyTerminal(
  { connector_id: 'telnet', argv: ['ls'], cwd: '/workspace', jail_root: '/workspace' }).decision === 'deny');
t('powershell read ok', S.classifyTerminal(
  { connector_id: 'powershell', argv: ['dir'], cwd: '/workspace', jail_root: '/workspace' }).decision === 'allow_sandbox_read');
const ev = S.classifyTerminal(req(['git', 'status'])).ledger_event;
t('ledger hash-only, no raw argv', /^[0-9a-f]{64}$/.test(ev.command_hash) &&
  !JSON.stringify(ev).includes('status'));
t('never executes', S.classifyTerminal(req(['ls'])).executes === false);

// HTML
const html = S.renderHtml(base);
t('html noindex', html.includes('noindex, nofollow'));
t('html no external resources', !/https?:\/\//.test(html) && !html.includes('<link'));
t('html canvas globe + panels', html.includes('id="globe"') &&
  (html.match(/class="panel"/g) || []).length === 8);
t('html theme colours', html.includes('#05070d') && html.includes('#ff4d00') &&
  html.includes('#00d4ff'));
t('html reduced motion', html.includes('prefers-reduced-motion'));
t('html honest counts/status', html.includes('connected 0') &&
  html.includes('simulated false') && html.includes('executes false'));
t('html deterministic', S.renderHtml(base) === html);

console.log(`world-surfaces ${pass}/${pass + fail} PASS`);
process.exit(fail ? 1 : 0);
