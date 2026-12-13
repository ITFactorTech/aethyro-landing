-- Applied live 2026-12-13. Same access rules, one SELECT policy per role (lint 0006).
-- Verified: row counts as anon (12 routines, 3 issues, 1 pack) and as a signed-in
-- user (13, 4, 1) are identical before and after.
alter policy ni_free on public.newsletter_issues to anon;
alter policy ni_premium on public.newsletter_issues using (
  is_premium = false
  or (is_premium = true and exists (
        select 1 from public.subscriptions s
        where s.user_id = (select auth.uid())
          and s.status = any (array['trialing','active']))));

alter policy pc_free on public.pack_content to anon;
alter policy pc_owned on public.pack_content using (
  is_free = true
  or exists (select 1 from public.purchases p
             where p.user_id = (select auth.uid())
               and p.product_key = pack_content.pack_key));

drop policy routines_public_read on public.user_routines;
drop policy routines_own on public.user_routines;
create policy routines_select on public.user_routines for select
  using (is_public = true or user_id = (select auth.uid()));
create policy routines_insert_own on public.user_routines for insert
  with check (user_id = (select auth.uid()));
create policy routines_update_own on public.user_routines for update
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy routines_delete_own on public.user_routines for delete
  using (user_id = (select auth.uid()));
