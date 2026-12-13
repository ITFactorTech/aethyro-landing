-- Applied live 2026-12-13 14:04 UTC via the Supabase connector (this file's
-- version matches the remote migration-history row, so `db push` treats it as applied).
-- add_newsletter_reaction accepted any slug from anyone (two junk rows proved it);
-- it now only accepts slugs that exist in newsletter_issues. is_admin() and
-- get_credit_balance() are no longer callable by logged-out visitors.
create or replace function public.add_newsletter_reaction(p_slug text, p_emoji text)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare v_count integer;
begin
  if p_emoji not in ('🔥','🧠','💡') then
    raise exception 'invalid emoji';
  end if;
  if not exists (select 1 from public.newsletter_issues where slug = p_slug) then
    raise exception 'unknown issue';
  end if;
  insert into public.newsletter_reactions(issue_slug, emoji, count)
    values (p_slug, p_emoji, 1)
    on conflict (issue_slug, emoji)
    do update set count = public.newsletter_reactions.count + 1
    returning count into v_count;
  return v_count;
end;
$function$;

revoke execute on function public.is_admin() from public, anon;
grant  execute on function public.is_admin() to authenticated, service_role;

revoke execute on function public.get_credit_balance() from public, anon;
grant  execute on function public.get_credit_balance() to authenticated, service_role;
