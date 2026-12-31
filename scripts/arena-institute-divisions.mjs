import {createRequire} from 'module';import fs from 'fs';
const require=createRequire(import.meta.url);
const I=require('../app/arena-institute-divisions.js');const m=I.buildModel();
fs.writeFileSync(new URL('../app/arena-institute-divisions.json',import.meta.url),JSON.stringify(m,null,2)+'\n');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const divCards=m.divisions.map(d=>`<article class="card"><h3>${esc(d.label)}</h3>
<p class="muted">Dean: <span class="accent">vacant</span> · ${d.departments.length} departments</p>
<ul>${d.departments.map(x=>`<li>${esc(x.label)} <span class="muted">— chair vacant · ${x.courses} catalog courses · 0 faculty · 0 students</span></li>`).join('')}</ul></article>`).join('\n');
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Aethyro Institute Divisions — draft</title>
<style>
*{box-sizing:border-box}body{background:#05070d;color:#e6e6e6;font-family:system-ui;margin:0;padding:24px;
background-image:radial-gradient(600px 300px at 15% 0%,#ff4d0022,transparent),radial-gradient(700px 400px at 85% 10%,#00d4ff18,transparent)}
h1{font-size:clamp(28px,5vw,52px);margin:0}.grad{background:linear-gradient(90deg,#fff,#00d4ff 55%,#ff4d00);
-webkit-background-clip:text;background-clip:text;color:transparent}.sub,.muted{color:#9aa7ba}.accent{color:#ff4d00}
.tabs{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0}button{background:#0b0e14;color:#e6e6e6;
border:1px solid #00d4ff66;border-radius:999px;padding:10px 18px;min-height:44px;cursor:pointer}
button[aria-selected=true]{background:#ff4d00;color:#fff;border-color:#ff4d00}
button:focus-visible{outline:2px solid #00d4ff;outline-offset:2px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
.card{border:1px solid #00d4ff44;border-radius:14px;padding:16px;background:#0b0e14cc;box-shadow:0 0 24px #00d4ff18}
.zero{font-size:34px;color:#00d4ff}.panel{border:1px solid #00d4ff55;border-radius:14px;padding:16px;background:#0b0e14cc}
[hidden]{display:none!important}li{margin:6px 0}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style><link rel="stylesheet" href="../holographic-theme.css"/></head><body>
<h1><span class="grad">AETHYRO INSTITUTE</span> DIVISIONS</h1>
<p class="sub">MIT/Caltech-like divisions — draft only, not accredited. 5 divisions · 15 departments · 40 catalog courses.
0 students · 0 faculty · 0 deans · 0 alumni · 0 papers · 0 endowment. Prestige earned, never declared.</p>
<div class="tabs" role="tablist" aria-label="Institute divisions">
<button role="tab" aria-selected="true" data-tab="divisions">Divisions</button>
<button role="tab" aria-selected="false" data-tab="registrar">Admissions &amp; Registrar</button>
<button role="tab" aria-selected="false" data-tab="exams">Curriculum &amp; Exams</button>
<button role="tab" aria-selected="false" data-tab="journals">Journals &amp; Conferences</button>
<button role="tab" aria-selected="false" data-tab="governance">Governance &amp; Accreditation</button>
<button role="tab" aria-selected="false" data-tab="economy">Alumni &amp; Endowment</button></div>
<section data-panel="divisions"><div class="cards">${divCards}</div></section>
<section data-panel="registrar" hidden><div class="panel"><h2>Admissions &amp; Registrar</h2>
<p><span class="zero">0</span> applications · <span class="zero">0</span> admitted · hash-only records</p>
<p class="muted">${esc(m.admissions_registrar.admissions_rule)}</p><p class="muted">${esc(m.admissions_registrar.registrar_rule)}</p></div></section>
<section data-panel="exams" hidden><div class="panel"><h2>Curriculum Catalog &amp; Exams</h2>
<p>40 catalog course slots (0 taught) · 6 labs · 6 library shelves · <span class="zero">0</span> exams taken</p>
<p class="muted">${esc(m.curriculum_catalog.rule)}</p><p class="muted">Exams: ${esc(m.exams.rule)}</p></div></section>
<section data-panel="journals" hidden><div class="cards">
${m.journals.map(j=>`<article class="card"><h3>${esc(j.journal_id)}</h3><p><span class="zero">0</span> papers</p><p class="muted">${esc(j.rule)}</p></article>`).join('')}
${m.conferences.map(c=>`<article class="card"><h3>${esc(c.conference_id)}</h3><p><span class="zero">0</span> talks · 0 attendees</p><p class="muted">${esc(c.rule)}</p></article>`).join('')}
</div></section>
<section data-panel="governance" hidden><div class="panel"><h2>Governance Charter</h2>
<ul>${m.governance.charter.map(a=>`<li>${esc(a)}</li>`).join('')}</ul>
<p class="muted">Bodies: ${m.governance.bodies.map(esc).join(' · ')}</p>
<h2>Accreditation: <span class="accent">not accredited</span></h2>
<ul>${m.accreditation.gates.map(g=>`<li>${esc(g)}</li>`).join('')}</ul>
<p class="muted">${esc(m.accreditation.rule)}</p></div></section>
<section data-panel="economy" hidden><div class="panel"><h2>Alumni &amp; Endowment</h2>
<p><span class="zero">0</span> alumni · <span class="zero">0</span> endowment credits · 0 credits issued</p>
<p class="muted">${esc(m.alumni.rule)}</p><p class="muted">${esc(m.economy.rule)}</p></div></section>
<script>
document.querySelectorAll('[data-tab]').forEach(function(b){b.addEventListener('click',function(){
document.querySelectorAll('[data-tab]').forEach(function(x){x.setAttribute('aria-selected',x===b?'true':'false');});
document.querySelectorAll('[data-panel]').forEach(function(p){p.hidden=p.dataset.panel!==b.dataset.tab;});});});
</script><script src="../holographic-theme.js" defer></script></body></html>\n`;
fs.writeFileSync(new URL('../app/arena-institute-divisions.html',import.meta.url),html);
console.log('divisions',m.counts.divisions,'departments',m.counts.departments,'hash',m.model_hash);
