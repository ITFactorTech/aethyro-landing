-- Applied live 2026-12-13. pgvector moves to the extensions schema (lint 0014).
-- The two classifier functions pin search_path to public only, so they get
-- extensions added to keep resolving the <=> operator. Verified after the move:
-- classify_router_tier and classify_decision return the same output as before;
-- match_* functions already had extensions on their search_path.
alter extension vector set schema extensions;
alter function public.classify_router_tier(extensions.vector) set search_path = public, extensions;
alter function public.classify_decision(text, extensions.vector) set search_path = public, extensions;
