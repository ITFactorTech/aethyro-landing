// Transfer solver CLI (prompt-only). Prereg:
// docs/prereg-2026-12-31-live-nokeys-transfer-solver.md
// Usage: node scripts/arena-transfer-solver.mjs <tasks.json> [answers.json]
// Input: {tasks:[{id,domain,prompt}]} or a bare task array, as emitted
// by arena-transfer-bench.mjs tasks mode. Input containing expected
// answers is refused (leak guard, exit 1, no output file written).
// Output: answers map JSON for arena-transfer-bench.mjs score mode.
import { writeFileSync } from 'node:fs';
import { readJsonFile } from './arena-json-file.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const solver = require('../app/arena-transfer-solver.js');
const [inPath, outPath] = process.argv.slice(2);
if (!inPath) { console.error('usage: arena-transfer-solver.mjs <tasks.json> [answers.json]'); process.exit(2); }
let parsed;
try { parsed = readJsonFile(inPath); }
catch (e) { console.error('tasks_unreadable'); process.exit(1); }
const tasks = Array.isArray(parsed) ? parsed : parsed.tasks;
let result;
try { result = solver.solveTasks(tasks); }
catch (e) { console.error(String(e && e.message || 'solver_refused')); process.exit(1); }
const text = JSON.stringify(result.answers, null, 2) + '\n';
if (outPath) writeFileSync(outPath, text); else process.stdout.write(text);
console.error(JSON.stringify({ ...result.summary, solver: result.solver, prompt_only: true }));
