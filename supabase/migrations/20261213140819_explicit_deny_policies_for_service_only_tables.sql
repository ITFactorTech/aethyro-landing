-- Applied live 2026-12-13. These tables are service-role only (no client grants);
-- an explicit deny-all policy documents that (lint 0008). The owner (postgres) and
-- service_role bypass RLS, so edge functions and SECURITY DEFINER functions are unaffected.
-- Also removes two test reaction rows left by earlier checks.
create policy "service role only" on public.admin_users            for all using (false) with check (false);
create policy "service role only" on public.agent_missions         for all using (false) with check (false);
create policy "service role only" on public.app_secrets            for all using (false) with check (false);
create policy "service role only" on public.bonus_blocked_domains  for all using (false) with check (false);
create policy "service role only" on public.decision_centroids     for all using (false) with check (false);
create policy "service role only" on public.model_router_centroids for all using (false) with check (false);
create policy "service role only" on public.provider_health        for all using (false) with check (false);
create policy "service role only" on public.purchase_funnel_events for all using (false) with check (false);
create policy "service role only" on public.rate_limit_counters    for all using (false) with check (false);
create policy "service role only" on public.testimonials           for all using (false) with check (false);

delete from public.newsletter_reactions
 where issue_slug in ('__reconciliation_test__', '__site_guardian_verify__');
