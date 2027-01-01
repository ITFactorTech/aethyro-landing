# Arena Transfer scoring receipt — 2026-12-31

- Commitment `0a3d6aec0d46c50ab5039ac91ff353d5b49cf9644cd8f4c519c743fc4cae15c9`, context `arena.transfer.unseen_domains:scoring-v1`, reveal_verified true
- Terry local PowerShell 19:44 EST, manifest 7/7 OK, seed never seen by Mira
- **600/600 correct, wrong 0, abstain 0**; each domain 100/100 (calendar, fx_fee, recipe_scale, dice_probability, map_scale, simple_interest); bars correct≥90% wrong≤1% abstain≤5% per domain and overall: all_pass true
- Defect disclosed: First solver step failed tasks_unreadable: PowerShell > redirect wrote UTF-16LE tasks file and Set-Content utf8 added BOM; solver expected plain UTF-8. Tasks file (253730 bytes, n=600) was converted losslessly to BOM-less UTF-8, solver then produced answers, score step reveal_verified true. No seed re-generation, no task regeneration, no bar change. Fix merged: arena-json-file.mjs accepts UTF-16LE/BE BOM, UTF-8 BOM, BOM-less UTF-16LE in solver and bench score.
- Ceiling: Templated six-domain prompt parsing on seeded unseen-domain set only; templates visible while authoring solver; not general intelligence. Promotion none, public_claim false, live_write false.
- Record: `app/arena-transfer-scoring.json`
