// Arena checkpoint offline verifier (LOCAL DRAFT). Node stdlib only,
// no network. Exit: 0 verified-as-labelled (VERIFIED or UNSIGNED),
// 1 verification failure, 2 usage/IO error.
// Usage: node scripts/arena-checkpoint-verify.mjs <export.json>
//          [--records-dir app] [--pubkey key.pem]
//          [--require-signature] [--allow-dummy] [--no-records]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyCheckpoint } from './arena-checkpoint-lib.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const exportPath = args.find((a) => !a.startsWith('--') &&
  a !== opt('--records-dir') && a !== opt('--pubkey'));
if (!exportPath) {
  console.error('usage: arena-checkpoint-verify.mjs <export.json> ' +
    '[--records-dir app] [--pubkey key.pem] [--require-signature] [--allow-dummy] [--no-records]');
  process.exit(2);
}
let cp;
try { cp = JSON.parse(fs.readFileSync(path.resolve(root, exportPath), 'utf8')); }
catch (e) {
  console.log(JSON.stringify({ verdict: 'FAILED', failures: [`export unreadable/corrupt: ${e.message}`] }, null, 1));
  process.exit(1);
}
let recordFiles = null;
if (!args.includes('--no-records')) {
  const dir = path.resolve(root, opt('--records-dir') || 'app');
  try {
    recordFiles = new Map(fs.readdirSync(dir)
      // checkpoint file itself is self-excluded from its own export
      .filter((f) => /^arena-.*-record\.json$/.test(f) && f !== 'arena-ledger-checkpoint-record.json').sort()
      .map((f) => [`app/${f}`, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))]));
  } catch (e) { console.error(`records dir unreadable: ${e.message}`); process.exit(2); }
}
let pubkeyPem = null;
if (opt('--pubkey')) {
  try { pubkeyPem = fs.readFileSync(path.resolve(root, opt('--pubkey')), 'utf8'); }
  catch (e) { console.error(`pubkey unreadable: ${e.message}`); process.exit(2); }
}
const result = verifyCheckpoint(cp, recordFiles, {
  pubkeyPem,
  requireSignature: args.includes('--require-signature'),
  allowDummy: args.includes('--allow-dummy'),
});
console.log(JSON.stringify({
  ...result,
  records_checked: recordFiles ? cp.ledger?.record_count : 0,
  records_dir_checked: !!recordFiles,
  ceiling: 'integrity of exported records only; not a capability or public claim',
}, null, 1));
process.exit(result.verdict === 'FAILED' ? 1 : 0);
