# Prereg — Living World Surfaces + Terminal Dock Sandbox (draft)
2026-12-30. Terry: continue ungated draft building. No live/public/merge/
deploy/keys/OAuth. Original site untouched.

## Scope
1. Holographic globe UI integrating the living-world projection: rotating
   dotted agent-Earth canvas, holographic city panels, detail console.
2. City surface map: Chat Port (chat), Forge (build/code/artifacts/apps),
   Relay (routines), Memory Vault (private memory), Arena, Agent Village,
   Connector Docks (39 catalog), Terminal Dock (WSL/PowerShell/SSH).
   Each surface declares: user task, storage boundary, world-visible signal
   (hashes/counts only, never private text), governor rule, status.
   All statuses draft/not_wired; no fake activity, counts only from the
   living-world projection summary passed in.
3. Terminal dock sandbox design as executable classifier: argv-only (no
   shell string), workspace jail, env secret scrub, network egress denied
   by default, resource caps, read-allowlist auto-in-sandbox only, writes/
   unknown queue for human approval, spend/public/admin/credential access
   denied even with approval, hash-only ledger event (raw argv never stored).

## Gates (fixed before code)
G1 model validates; surfaces exactly the 8 declared; flags closed
   (public_claim/live_write/simulated false, promotion none).
G2 counts fidelity: buildings/docks/events equal living-world summary input.
G3 privacy: no surface exposes private text; world signal hashes/counts only.
G4 terminal classifier: read allowlist auto-sandbox; write/unknown queue;
   deny list (admin, credential paths, git push, network tools, destructive)
   denied even approved; shell string, jail escape, secret env, over-cap
   timeout/output all denied; ledger event hash-only.
G5 HTML: noindex, no external resources, canvas globe + panels + detail,
   reduced-motion, theme colours only (#05070d/#ff4d00/#00d4ff family).
G6 mutations rehashed still rejected (live, connected, fake count, private
   text signal, terminal live).
Ceiling: design/projection draft. Nothing wired to real chat/build/routine/
memory/terminal; no capability or public claim added.
