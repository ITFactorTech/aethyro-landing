import {createRequire} from 'module';import fs from 'fs';
const require=createRequire(import.meta.url);
const I=require('../app/arena-institute-operations.js');const m=I.buildModel();
fs.writeFileSync(new URL('../app/arena-institute-operations.json',import.meta.url),JSON.stringify(m,null,2)+'\n');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const termCards=m.operations_calendar.terms.map(t=>`<article class="card"><h3>${esc(t.term_id)}</h3>
<p class="muted">${esc(t.calendar_basis)} · <span class="accent">0 events held</span></p>
<ul>${t.phases.map(p=>`<li>${esc(p.phase)} <span class="muted">— weeks ${p.week_start}–${p.week_end} · scheduled design · 0 held</span></li>`).join('')}</ul></article>`).join('\n');
const stageList=stages=>`<ol>${stages.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`;
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Aethyro Institute Operations — draft</title>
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
<h1><span class="grad">AETHYRO INSTITUTE</span> OPERATIONS</h1>
<p class="sub">How the Institute runs day-to-day — draft only, not accredited, not live.
0 applicants · 0 enrolled · 0 sessions taught · 0 lab bookings · 0 submissions · 0 talks · 0 alumni · 0 endowment.
Prestige earned, never declared.</p>
<div class="tabs" role="tablist" aria-label="Institute operations">
<button role="tab" aria-selected="true" data-tab="calendar">Calendar</button>
<button role="tab" aria-selected="false" data-tab="admissions">Admissions Cycle</button>
<button role="tab" aria-selected="false" data-tab="courses">Course Delivery</button>
<button role="tab" aria-selected="false" data-tab="labs">Lab Scheduling</button>
<button role="tab" aria-selected="false" data-tab="journals">Journal Peer Review</button>
<button role="tab" aria-selected="false" data-tab="conferences">Conferences</button>
<button role="tab" aria-selected="false" data-tab="ledger">Alumni &amp; Endowment Ledger</button>
<button role="tab" aria-selected="false" data-tab="world">Living World</button></div>
<section data-panel="calendar"><div class="cards">${termCards}</div>
<p class="muted">${esc(m.operations_calendar.rule)}</p></section>
<section data-panel="admissions" hidden><div class="panel"><h2>Admissions Cycle</h2>
<p><span class="zero">0</span> applicants · <span class="zero">0</span> admitted · <span class="zero">0</span> enrolled</p>
${stageList(m.admissions_cycle.stages)}<p class="muted">${esc(m.admissions_cycle.rule)}</p></div></section>
<section data-panel="courses" hidden><div class="panel"><h2>Course Delivery</h2>
<p>40 catalog courses · <span class="zero">0</span> taught · <span class="zero">0</span> sessions · 0 instructors appointed</p>
<p class="muted">Modes: ${m.course_delivery.modes.map(esc).join(' · ')} — ${esc(m.course_delivery.cadence)}</p>
<p class="muted">${esc(m.course_delivery.rule)}</p></div></section>
<section data-panel="labs" hidden><div class="cards">
${m.lab_scheduling.labs.map(l=>`<article class="card"><h3>${esc(l.lab_id)}</h3>
<p><span class="zero">0</span> bookings · 0 occupants</p><p class="muted">${esc(l.rule)}</p></article>`).join('')}
</div></section>
<section data-panel="journals" hidden><div class="panel"><h2>Journal Peer Review</h2>
<p><span class="zero">0</span> submissions · <span class="zero">0</span> reviews · <span class="zero">0</span> papers</p>
${stageList(I.REVIEW_STAGES)}
<div class="cards">${m.journal_peer_review.journals.map(j=>`<article class="card"><h3>${esc(j.journal_id)}</h3>
<p class="muted">${esc(j.rule)}</p></article>`).join('')}</div></div></section>
<section data-panel="conferences" hidden><div class="cards">
${m.conference_proceedings.conferences.map(c=>`<article class="card"><h3>${esc(c.conference_id)}</h3>
<p><span class="zero">0</span> talks · 0 proceedings</p><p class="muted">${esc(c.rule)}</p></article>`).join('')}
</div></section>
<section data-panel="ledger" hidden><div class="panel"><h2>Alumni &amp; Endowment Ledger</h2>
<p><span class="zero">0</span> alumni · <span class="zero">0</span> ledger entries · <span class="zero">0</span> endowment credits</p>
<p class="muted">${esc(m.alumni_endowment_ledger.genesis)}</p>
<p class="muted">${esc(m.alumni_endowment_ledger.rule)}</p></div></section>
<section data-panel="world" hidden><div class="panel"><h2>Living World Integration</h2>
<ul>${m.living_world_integration.signals.map(s=>`<li>${esc(s.source)} <span class="muted">— ${esc(s.signal)} signal · ${esc(s.rule)} · not live</span></li>`).join('')}</ul>
<p class="muted">${esc(m.living_world_integration.rule)}</p></div></section>
<script>
document.querySelectorAll('[data-tab]').forEach(function(b){b.addEventListener('click',function(){
document.querySelectorAll('[data-tab]').forEach(function(x){x.setAttribute('aria-selected',x===b?'true':'false');});
document.querySelectorAll('[data-panel]').forEach(function(p){p.hidden=p.dataset.panel!==b.dataset.tab;});});});
</script><script src="../holographic-theme.js" defer></script></body></html>\n`;
fs.writeFileSync(new URL('../app/arena-institute-operations.html',import.meta.url),html);
console.log('terms',m.counts.terms,'labs',m.counts.labs,'hash',m.model_hash);
