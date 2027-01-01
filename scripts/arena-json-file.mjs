// JSON file reader tolerant of PowerShell redirection encodings.
// Windows PowerShell `>` writes UTF-16LE (BOM FF FE); Set-Content
// -Encoding utf8 writes UTF-8 BOM. Both broke JSON.parse(readFileSync
// utf8) during Terry's transfer scoring 2026-12-31 (tasks_unreadable).
// Detect BOMs, plus BOM-less UTF-16LE/BE via NUL pattern, then parse.
import { readFileSync } from 'node:fs';
export function decodeJsonBytes(buf) {
  let text;
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) text = buf.toString('utf16le').slice(1);
  else if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    const swapped = Buffer.alloc(buf.length - 2);
    for (let i = 2; i + 1 < buf.length; i += 2) { swapped[i-2] = buf[i+1]; swapped[i-1] = buf[i]; }
    text = swapped.toString('utf16le');
  } else if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) text = buf.toString('utf8').slice(1);
  else if (buf.length >= 4 && buf[0] !== 0 && buf[1] === 0 && buf[2] !== 0 && buf[3] === 0) text = buf.toString('utf16le');
  else text = buf.toString('utf8');
  return JSON.parse(text.replace(/^\uFEFF/, ''));
}
export function readJsonFile(path) { return decodeJsonBytes(readFileSync(path)); }
