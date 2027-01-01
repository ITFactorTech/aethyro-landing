// Session honesty (2026-12-29): a failed session check must not look
// like being signed out (chat guest demotion / admin login loop), and
// sign-out must not redirect looking signed out on failure.
// Run: node supabase/functions/_tests/node/session-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("chat: session-check failure toasts before guest mode", () => {
  assert.match(chat, /try\{ s=await supabase\.auth\.getSession\(\); \}catch\(e\)\{ s=\{error:e\}; \}/);
  assert.match(chat, /if\(s && s\.error\)\{[\s\S]*?Could not verify your sign-in[\s\S]*?enterAnonymousMode\(\); return;/);
});
t("admin: session error shows error screen, no login redirect; init catch", () => {
  assert.match(admin, /error: sessionError \} = await sb\.auth\.getSession\(\)/);
  assert.match(admin, /if \(sessionError\) \{[\s\S]*?Could not verify your session[\s\S]*?return;\n  \}/);
  assert.match(admin, /init\(\)\.catch\(err => \{[\s\S]*?Failed to load admin/);
  assert.ok(!/\ninit\(\);\n/.test(admin));
});
t("dashboard: sign-out redirects only on confirmed success", () => {
  assert.ok(!dash.includes("await supabase.auth.signOut(); location.href"));
  assert.match(dash, /if\(btn\.disabled\) return;/);
  assert.match(dash, /if\(signOutResultState\(r\)!=='signed-out'\)\{[\s\S]*?Sign out failed — retry[\s\S]*?return;\n        \}\n        location\.href = '\.\/login\.html';/);
});
console.log(`session-honesty: ${n}/${n} PASS`);
