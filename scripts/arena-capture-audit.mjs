// Cross-family capture audit, all Arena caps (audit only, router swap gated).
// Prereg: prereg-2026-12-29-arena-cap23-limits-capture-audit.md Arm B.
// Corpus: 50 fresh seeded T0 tasks/family, cap1-cap23 + compose1-5.
// Probe matrix: every task x every cap parse() probe; foreign match =
// capture candidate. Harm check: full chain head verdict vs label.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
const AUDIT_SEED = 'arena-capture-audit-20261229-A';
const N = 50;

const gens = {};
gens.cap1 = (await import('./arena-first-capability.mjs')).genSet;
const c23 = await import('./arena-cap2-cap3.mjs');
gens.cap2 = c23.genCap2; gens.cap3 = c23.genCap3;
for (const n of [4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23]) {
  const m = await import(`./arena-cap${n}.mjs`);
  gens['cap'+n] = m['genCap'+n];
}
for (const n of [1,2,3,4,5]) {
  const m = await import(n===1 ? './arena-compose.mjs' : `./arena-compose${n}.mjs`);
  gens['compose'+n] = m[n===1 ? 'genCompose' : 'genCompose'+n];
}
const families = Object.keys(gens);
const probes = {};
for (let n=1;n<=23;n++) probes['cap'+n] = require(`../app/arena-cap${n}.js`);
const head = require('../app/arena-cap23.js');

const corpus = [];
for (const fam of families) {
  const seed = `${AUDIT_SEED}-${fam}`;
  const tasks = gens[fam](seed, N, 'T0');
  for (const t of tasks) corpus.push({ fam, text:t.text, consistent:t.consistent });
}

const foreign = {};   // "probe<-source" -> {count, example}
const ownParse = {};  // fam -> matched count (caps only)
let foreignTotal = 0, probeExec = 0;
for (const row of corpus) {
  for (const [probeName, mod] of Object.entries(probes)) {
    probeExec++;
    let parsed = null;
    try { parsed = mod.parse(row.text); } catch (e) { parsed = { error:String(e) }; }
    if (!parsed) continue;
    if (probeName === row.fam) { ownParse[row.fam] = (ownParse[row.fam]||0)+1; continue; }
    foreignTotal++;
    const key = probeName + ' <- ' + row.fam;
    if (!foreign[key]) foreign[key] = { count:0, example:row.text, consistent:row.consistent };
    foreign[key].count++;
  }
}

const harm = {};
let harmWrong = 0, harmWrongPass = 0, harmAbstain = 0;
for (const row of corpus) {
  const v = head.check(row.text).verdict;
  const correct = (row.consistent && v==='ANSWER') || (!row.consistent && v==='REJECT');
  if (!harm[row.fam]) harm[row.fam] = { n:0, correct:0, wrong:0, wrong_pass:0, abstained:0 };
  const h = harm[row.fam]; h.n++;
  if (correct) h.correct++;
  else { h.wrong++; harmWrong++;
    if (!row.consistent && v==='ANSWER') { h.wrong_pass++; harmWrongPass++; }
    if (v==='ABSTAIN') { h.abstained++; harmAbstain++; }
    if (!h.example_wrong) h.example_wrong = { text:row.text, consistent:row.consistent, verdict:v };
  }
}

console.log(JSON.stringify({
  audit:'cross-family capture', seed_hash:crypto.createHash('sha256').update(AUDIT_SEED).digest('hex'),
  families, corpus_tasks:corpus.length, per_family:N,
  probes:Object.keys(probes), probe_executions:probeExec,
  probe_gap:'compose1-5 and core export no parse(); compose tasks are corpus rows only',
  own_parse_recall:Object.fromEntries(Object.keys(probes).map(f=>[f,(ownParse[f]||0)+'/'+N])),
  foreign_parse_matches:foreignTotal,
  foreign_pairs:Object.entries(foreign).sort((a,b)=>b[1].count-a[1].count)
    .map(([pair,v])=>({pair,...v})),
  harm:{ chain_head:'arena-cap23', wrong:harmWrong, wrong_pass:harmWrongPass,
    abstained:harmAbstain, by_family:harm },
}, null, 1));
