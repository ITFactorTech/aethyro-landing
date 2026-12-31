// Aethyro Living World Surfaces + Terminal Dock Sandbox (local draft).
// Prereg: docs/arena-world-surfaces-prereg-2026-12-30.md
// Projection/design only: nothing wired to real chat/build/routine/memory/
// terminal, no live/public/keys. World-visible signals are hashes/counts
// only; private text never enters the model. Terminal classifier is the
// sandbox design made executable — it classifies, it never executes.
(function (root) {
  'use strict';
  var CEILING = 'Draft projection/design only: city surfaces are declared ' +
    'mappings over existing product areas, not wired integrations; counts ' +
    'come from the living-world ledger fold; terminal dock is a sandbox ' +
    'classifier that never executes. No live feed, no connected account, ' +
    'no public claim, not autonomy, not general intelligence.';
  var SURFACES = [
    { city_id: 'chat-port', label: 'Chat Port', task: 'chatting',
      storage: 'per-user conversations/messages in product DB (RLS); world stores none',
      signal: 'hashes/counts only; verdict label only when a checker ran, else unverified',
      governor: 'reads auto; sends are user-initiated; ABSTAIN shown, never fake confidence' },
    { city_id: 'forge', label: 'Forge', task: 'building/coding/artifacts/apps',
      storage: 'per-user projects/artifacts in product DB; world stores hashes only',
      signal: 'build/test event hashes; plot lights only on recorded verified events',
      governor: 'writes queue for approval; deploys public-gated, denied in draft' },
    { city_id: 'relay', label: 'Relay', task: 'routines/scheduled work',
      storage: 'per-user routines/run-log in product DB; world stores hashes only',
      signal: 'run event hashes; failures/truncation disclosed, never silent',
      governor: 'routine creation user-initiated; external sends queue for approval' },
    { city_id: 'memory-vault', label: 'Memory Vault', task: 'user memory',
      storage: 'private per-user memory; export/forget supported; world stores none',
      signal: 'aggregate counts only; memory text never world-visible',
      governor: 'reads scoped to owner; writes user-visible; forget deletes' },
    { city_id: 'arena', label: 'Arena', task: 'challenges/proof cards',
      storage: 'capability ledger records; submitted sets burned for promotion',
      signal: 'ledger event hashes, tier labels recomputed, retention pending shown',
      governor: 'quarantine intake; no direct learning; promotion Terry tap' },
    { city_id: 'agent-village', label: 'Agent Village', task: 'agent plots/families',
      storage: 'ledger-derived plots; lineage DAG design draft',
      signal: 'plot counts earned by verified work only; empty shown empty',
      governor: 'engagement never scored; child agents unverified until re-earned' },
    { city_id: 'connector-docks', label: 'Connector Docks', task: 'per-user external accounts',
      storage: 'encrypted per-user token vault (design); world stores manifests only',
      signal: 'dock status counts only; all not_connected in draft',
      governor: 'reads auto when connected; writes queue; spend/public denied' },
    { city_id: 'terminal-dock', label: 'Terminal Dock', task: 'WSL/PowerShell/SSH sandbox',
      storage: 'user-paired device; keys stay on device; world stores command hashes only',
      signal: 'command hash + classification only; raw argv/output never stored',
      governor: 'sandbox classifier below; exec never read-auto on real device' },
  ];
  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ':' + canonical(v[k]); }).join(',') + '}';
  }
  function sha256(s) {
    try { var c = (typeof require !== 'undefined') && require('crypto');
      if (c) return c.createHash('sha256').update(s, 'utf8').digest('hex');
    } catch (e) {}
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'fnv1a32-' + ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g,
    function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;',
      '"': '&quot;', "'": '&#39;' }[ch]; }); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function buildModel(summary) {
    if (!summary || typeof summary !== 'object') throw new Error('summary_required');
    var m = {
      version: 1, name: 'Aethyro Living World Surfaces',
      prereg: 'docs/arena-world-surfaces-prereg-2026-12-30.md',
      ceiling: CEILING, public_claim: false, live_write: false,
      simulated: false, promotion: 'none', feed: 'none',
      counts: { buildings: summary.buildings, docks: summary.docks,
        ledger_events: summary.ledger_events,
        docks_connected: 0, surfaces: SURFACES.length },
      surfaces: SURFACES.map(function (s) {
        return Object.assign({}, s, { status: 'draft_not_wired',
          live: false, private_text_visible: false });
      }),
      terminal: { status: 'sandbox_design_only', live: false,
        executes: false, connectors: ['wsl', 'powershell', 'ssh'],
        network_egress: 'denied_by_default', shell_string: 'rejected',
        caps: { timeout_ms_max: 30000, output_bytes_max: 65536 } },
    };
    m.model_hash = modelHash(m);
    return m;
  }
  function modelHash(m) {
    var c = clone(m); delete c.model_hash; return sha256(canonical(c));
  }
  function validateModel(m, summary) {
    var p = [];
    if (!m || typeof m !== 'object') return { valid: false, problems: ['model_missing'] };
    if (m.public_claim !== false || m.live_write !== false ||
        m.simulated !== false || m.promotion !== 'none' || m.feed !== 'none')
      p.push('flags_not_closed');
    if (m.ceiling !== CEILING) p.push('ceiling_changed');
    if (!Array.isArray(m.surfaces) ||
        m.surfaces.map(function (s) { return s.city_id; }).join(',') !==
        SURFACES.map(function (s) { return s.city_id; }).join(','))
      p.push('surface_set_mismatch');
    else m.surfaces.forEach(function (s, i) {
      var ref = SURFACES[i];
      ['label', 'task', 'storage', 'signal', 'governor'].forEach(function (k) {
        if (s[k] !== ref[k]) p.push('surface_field_changed:' + s.city_id + ':' + k);
      });
      if (s.status !== 'draft_not_wired' || s.live !== false)
        p.push('surface_live:' + s.city_id);
      if (s.private_text_visible !== false) p.push('private_text_visible:' + s.city_id);
      if (!/hash|count|none|manifest|status|aggregate|event/.test(s.signal))
        p.push('signal_not_hash_count:' + s.city_id);
    });
    if (summary) {
      if (!m.counts || m.counts.buildings !== summary.buildings ||
          m.counts.docks !== summary.docks ||
          m.counts.ledger_events !== summary.ledger_events)
        p.push('counts_fidelity');
    }
    if (!m.counts || m.counts.docks_connected !== 0 ||
        m.counts.surfaces !== SURFACES.length) p.push('counts_closed');
    var t = m.terminal || {};
    if (t.status !== 'sandbox_design_only' || t.live !== false ||
        t.executes !== false || t.network_egress !== 'denied_by_default' ||
        t.shell_string !== 'rejected') p.push('terminal_not_sandbox');
    if (m.model_hash !== modelHash(m)) p.push('model_hash_mismatch');
    return { valid: p.length === 0, problems: p };
  }

  // ---- Terminal dock sandbox classifier (never executes) ----
  var READ_OK = { pwd: 1, ls: 1, dir: 1, whoami: 1, hostname: 1,
    'node --version': 1, 'git status': 1, 'git log': 1, 'git diff': 1,
    'git branch': 1 };
  var DENY_CMD = { sudo: 'admin', su: 'admin', shutdown: 'destructive',
    reboot: 'destructive', format: 'destructive', mkfs: 'destructive',
    curl: 'network_egress', wget: 'network_egress', nc: 'network_egress',
    ssh: 'network_egress', scp: 'network_egress', ftp: 'network_egress' };
  var SECRET_RE = /(^|\/)(\.ssh|\.env|id_rsa|id_ed25519|credentials|.*\.pem|.*\.key)(\/|$)/i;
  var SECRET_ENV = /(KEY|TOKEN|SECRET|PASSWORD|AUTH|CREDENTIAL|PRIVATE)/i;
  function classifyTerminal(req) {
    function out(decision, reason) {
      return { decision: decision, reason: reason, executes: false,
        live: false,
        ledger_event: { type: 'terminal_classification',
          connector_id: (req && req.connector_id) || null,
          command_hash: sha256(canonical((req && req.argv) || null)),
          decision: decision, reason: reason } };
    }
    if (!req || typeof req !== 'object') return out('deny', 'request_missing');
    if (['wsl', 'powershell', 'ssh'].indexOf(req.connector_id) < 0)
      return out('deny', 'unknown_terminal_connector');
    if (typeof req.argv === 'string') return out('deny', 'shell_string_rejected');
    if (!Array.isArray(req.argv) || !req.argv.length ||
        req.argv.some(function (a) { return typeof a !== 'string' || !a; }))
      return out('deny', 'argv_invalid');
    if (/[;&|`$><\n]/.test(req.argv[0])) return out('deny', 'argv0_metachar');
    var jail = req.jail_root, cwd = req.cwd;
    if (typeof jail !== 'string' || typeof cwd !== 'string' ||
        (cwd !== jail && cwd.indexOf(jail.replace(/\/?$/, '/')) !== 0) ||
        cwd.indexOf('..') >= 0) return out('deny', 'cwd_outside_jail');
    if ((req.timeout_ms || 0) > 30000 || (req.output_bytes || 0) > 65536)
      return out('deny', 'resource_cap_exceeded');
    if (req.network === true) return out('deny', 'network_egress_denied');
    var env = req.env_keys || [];
    if (!Array.isArray(env) || env.some(function (k) { return SECRET_ENV.test(k); }))
      return out('deny', 'secret_env_scrubbed');
    var joined = req.argv.join(' ');
    if (req.argv.some(function (a) { return SECRET_RE.test(a); }))
      return out('deny', 'credential_path_denied');
    var cmd = req.argv[0].split(/[\\/]/).pop().toLowerCase();
    if (DENY_CMD[cmd]) return out('deny', DENY_CMD[cmd]);
    if (/^git\s+push\b/.test(joined)) return out('deny', 'public_action_denied');
    if (/^(rm|del|rmdir)\b.*\s(-rf|\/s|\/q|\*)/.test(joined) ||
        joined === 'rm -rf /') return out('deny', 'destructive');
    if (cmd === 'cat' || cmd === 'type' || cmd === 'head' || cmd === 'tail') {
      var target = req.argv[1] || '';
      if (target.indexOf('..') >= 0 || target.charAt(0) === '/' ||
          /^[a-z]:\\/i.test(target)) return out('deny', 'read_outside_jail');
      return out('allow_sandbox_read', 'read_allowlist');
    }
    var two = req.argv.slice(0, 2).join(' ');
    if (READ_OK[cmd] || READ_OK[two] || READ_OK[joined])
      return out('allow_sandbox_read', 'read_allowlist');
    if (req.approved_by) return out('allow_sandbox_write_approved', 'human_approved');
    return out('queue_approval', 'write_or_unknown_requires_human');
  }

  function renderHtml(m) {
    var panels = m.surfaces.map(function (s) {
      return '<button type="button" class="panel" data-city="' + esc(s.city_id) +
        '"><strong>' + esc(s.label) + '</strong><span>' + esc(s.task) +
        '</span><em>' + esc(s.status) + '</em></button>';
    }).join('');
    var data = JSON.stringify(m.surfaces).replace(/</g, '\\u003c');
    return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="UTF-8"/>' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0"/>' +
    '<meta name="robots" content="noindex, nofollow"/>' +
    '<title>Aethyro Living World — Surfaces (draft)</title><style>' +
    ':root{--bg:#05070d;--orange:#ff4d00;--cyan:#00d4ff;--text:#e8f4ff;--muted:#8fb8cc}' +
    '*{box-sizing:border-box}body{margin:0;background:radial-gradient(900px 500px at 50% -10%,rgba(0,212,255,.16),transparent),radial-gradient(700px 400px at 85% 10%,rgba(255,77,0,.13),transparent),var(--bg);color:var(--text);font-family:system-ui,sans-serif;line-height:1.6}' +
    'main{max-width:1100px;margin:0 auto;padding:2.5rem 1.25rem}' +
    'h1{text-shadow:0 0 24px rgba(0,212,255,.45)}.badge{color:var(--orange);border:1px solid var(--orange);border-radius:999px;padding:.15rem .6rem;font-size:.75rem}' +
    '.muted{color:var(--muted);max-width:76ch}.stage{display:grid;grid-template-columns:1fr 1fr;gap:1rem;align-items:center}' +
    'canvas{width:100%;aspect-ratio:1;max-height:520px}' +
    '.panels{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:.7rem}' +
    '.panel{min-height:88px;text-align:left;border:1px solid rgba(0,212,255,.45);border-radius:14px;background:linear-gradient(160deg,rgba(0,212,255,.12),rgba(255,77,0,.05));color:var(--text);padding:.8rem;cursor:pointer;font:inherit;box-shadow:0 0 18px rgba(0,212,255,.15)}' +
    '.panel span,.panel em{display:block;color:var(--muted);font-size:.85rem;font-style:normal}' +
    '.panel.active{border-color:var(--orange);box-shadow:0 0 22px rgba(255,77,0,.4)}' +
    '#detail{margin-top:1.2rem;border:1px solid rgba(255,77,0,.45);border-radius:16px;padding:1.2rem;background:rgba(255,77,0,.05)}' +
    '.row{display:flex;gap:1rem;margin:.35rem 0}.k{flex:0 0 130px;color:var(--muted)}' +
    ':focus-visible{outline:3px solid var(--cyan);outline-offset:2px}' +
    '@media(max-width:720px){.stage{grid-template-columns:1fr}.row{flex-direction:column;gap:.1rem}}' +
    '@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}' +
    '</style></head><body><main>' +
    '<h1>Living World Surfaces <span class="badge">DRAFT — not live, not public</span></h1>' +
    '<p class="muted">' + esc(m.ceiling) + '</p>' +
    '<p class="muted">Buildings ' + m.counts.buildings + ' · ledger events ' +
    m.counts.ledger_events + ' · connector docks ' + m.counts.docks +
    ' (connected ' + m.counts.docks_connected + ') · feed none · simulated false</p>' +
    '<div class="stage"><canvas id="globe" width="640" height="640" ' +
    'aria-label="Holographic agent Earth globe, decorative projection"></canvas>' +
    '<div class="panels">' + panels + '</div></div>' +
    '<section id="detail" aria-live="polite"></section>' +
    '<p class="muted">Terminal Dock: sandbox classifier only, executes false, ' +
    'network egress denied by default, shell strings rejected, command hashes only.</p>' +
    '</main><script>var SURFACES=' + data + ';' +
    'function show(id){var s=SURFACES.filter(function(x){return x.city_id===id})[0];' +
    'document.querySelectorAll(".panel").forEach(function(b){b.classList.toggle("active",b.dataset.city===id)});' +
    'document.getElementById("detail").innerHTML="<h2>"+s.label+"</h2>"+' +
    '[["Task",s.task],["Storage",s.storage],["World signal",s.signal],["Governor",s.governor],["Status",s.status+" · live "+s.live]].map(function(r){return "<div class=\\"row\\"><span class=\\"k\\">"+r[0]+"</span><span>"+r[1]+"</span></div>"}).join("");}' +
    'document.querySelectorAll(".panel").forEach(function(b){b.addEventListener("click",function(){show(b.dataset.city)})});show("chat-port");' +
    // Dotted holographic globe: deterministic sphere points, rotating.
    'var cv=document.getElementById("globe"),ctx=cv.getContext("2d"),pts=[];' +
    'for(var i=0;i<900;i++){var y=1-(i/899)*2,r=Math.sqrt(1-y*y),th=i*2.399963;' +
    'pts.push([Math.cos(th)*r,y,Math.sin(th)*r]);}' +
    'var cities=SURFACES.map(function(s,i){var a=i/SURFACES.length*Math.PI*2;' +
    'return[Math.cos(a)*0.82,(i%3-1)*0.45,Math.sin(a)*0.82]});' +
    'var reduced=matchMedia("(prefers-reduced-motion: reduce)").matches,t0=0;' +
    'function draw(t){var a=reduced?0.6:t/6000;ctx.clearRect(0,0,640,640);' +
    'ctx.strokeStyle="rgba(0,212,255,.5)";ctx.beginPath();ctx.arc(320,320,250,0,7);ctx.stroke();' +
    'ctx.strokeStyle="rgba(255,77,0,.55)";ctx.beginPath();ctx.ellipse(320,320,300,90,-0.35,0,7);ctx.stroke();' +
    'pts.forEach(function(p){var x=p[0]*Math.cos(a)-p[2]*Math.sin(a),z=p[0]*Math.sin(a)+p[2]*Math.cos(a);' +
    'if(z<-0.15)return;ctx.fillStyle=z>0.45?"rgba(255,77,0,.9)":"rgba(0,212,255,.75)";' +
    'ctx.fillRect(320+x*250,320-p[1]*250,2.4,2.4);});' +
    'cities.forEach(function(p){var x=p[0]*Math.cos(a)-p[2]*Math.sin(a),z=p[0]*Math.sin(a)+p[2]*Math.cos(a);' +
    'if(z<0)return;ctx.fillStyle="#ff4d00";ctx.beginPath();' +
    'ctx.arc(320+x*250,320-p[1]*250,6,0,7);ctx.fill();});' +
    'if(!reduced)requestAnimationFrame(draw);}requestAnimationFrame(draw);' +
    '</script></body></html>\n';
  }

  var api = { SURFACES: SURFACES, CEILING: CEILING, buildModel: buildModel,
    validateModel: validateModel, modelHash: modelHash,
    classifyTerminal: classifyTerminal, renderHtml: renderHtml };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaWorldSurfaces = api;
})(typeof window !== 'undefined' ? window : globalThis);
