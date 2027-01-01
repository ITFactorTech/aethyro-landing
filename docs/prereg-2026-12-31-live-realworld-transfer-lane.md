# Preregistration — Live Real-World + Transfer Lane (2026-12-31)

Status: frozen before candidate code in this lane. Terry direction
2026-12-31 18:55 EST: start live real-world + general-intelligence lane.
Retention checkpoints never block this work.

## Why

Promo1–Promo Ultimate proved a bounded deterministic checker under
Terry-held seed custody (400/400, wrong-PASS 0 each). More of the same
family adds little. This lane points the same receipt discipline at
(1) live external records and (2) problem domains outside the promo
bundle families. Neither alone proves general intelligence; together
with real organic problems they are the path toward evidence that
could, over time, support a broader claim. No such claim is made here.

## Lane A — Live read-only verification (SEC / SAM / arXiv / OpenAlex)

- Read-only GET only. Allowlisted hosts only: `data.sec.gov`,
  `api.sam.gov`, `export.arxiv.org`, `api.openalex.org`.
  Any other host, scheme, or redirect off-allowlist: fail closed.
- Quarantine: fetched bytes are never executed, never rendered as
  HTML, never fed to a model as instructions. The engine verifies
  structured fields only and emits a cited receipt: source URL,
  fetched-at timestamp, payload SHA-256, extracted record id,
  per-check results, verdict PASS / FAIL / ABSTAIN.
- Fail-closed: malformed payload, missing fields, hash mismatch, or
  unconfigured credential (SAM.gov requires an api_key) ⇒ ABSTAIN
  with reason. ABSTAIN is never counted as PASS.
- A PASS means only: this live record, at fetch time, satisfied the
  stated structural/consistency checks. It does not mean the record's
  contents are true in the world, and it is not a capability claim.
- Size cap, timeout, descriptive User-Agent, no keys in code or logs.
  SAM key, if Terry later provides one, comes from environment only.

## Lane B — Organic intake (real problems)

- Existing commit-then-reveal intake (`arena-organic-submit.html`)
  is the entry point; this lane adds a hub page linking it.
- `organic_new` stays exactly what the ledger says (0 at prereg time)
  until Terry submits a real hash-committed problem and it is
  processed. Submissions are burned for promotion, count toward no n,
  and are never trained on. Deficit clusters need ≥3 (candidate) /
  ≥10 (quest-eligible, human review) before any candidate family is
  preregistered — on fresh authored tasks, never on submissions.

## Lane C — Unseen-domain transfer benchmark

Domains declared outside the Promo1–Ultimate bundle families:
calendar arithmetic, FX conversion with fee, recipe scaling,
dice probability, map-scale distance, simple-interest loan payoff.
"Unseen" means unseen by the promo bundle/checker lineage; it does
not mean unseen by any language model, and results must be reported
with that ceiling.

- Generator: seeded PRNG from a Terry-held seed at scoring time;
  commitment recorded before scoring, seed never seen by Mira.
- n = 600 (100 per domain), fixed before any run.
- Scoring an external solver's answers JSON: correct / wrong /
  ABSTAIN per item. Confident-wrong is the wrong-PASS analogue.
- Bars (all must hold, per domain AND overall; no averaging away a
  failed domain): correct ≥ 90%, wrong ≤ 1%, abstain ≤ 5%.
- Baseline: Promo Ultimate checker on the same prompts, expected to
  ABSTAIN (it has no claim shape for these domains). Baseline result
  is reported, not assumed.
- A pass licenses only: "solver X met preregistered bars on this
  seeded unseen-domain set." Not general intelligence, not promotion,
  not a public claim without Terry's separate tap.
- This build ships the benchmark + scorer + tests. Scoring a real
  solver is a later custody step; no score is claimed in this build.

## Guardrails

No sealed/test/spent-set tuning. No bar-lowering after results.
Receipts on FAIL and PASS alike. live_write=false for all lane
surfaces; hub page noindex until Terry approves public wording.
Money, keys, OAuth registration, and public launch remain gated taps.
