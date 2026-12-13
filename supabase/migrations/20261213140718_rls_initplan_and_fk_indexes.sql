-- Applied live 2026-12-13. Same rules, auth.uid() evaluated once per query
-- (advisor lint 0003), plus covering indexes for 13 foreign keys (lint 0001).
alter policy routine_webhooks_own on public.routine_webhooks using (
  exists (select 1 from public.user_routines
          where user_routines.id = routine_webhooks.routine_id
            and user_routines.user_id = (select auth.uid())));
alter policy api_keys_own on public.api_keys using ((select auth.uid()) = user_id);
alter policy generation_receipts_select_own on public.generation_receipts using ((select auth.uid()) = user_id);
alter policy routine_run_log_select_own on public.routine_run_log using (user_id = (select auth.uid()));
alter policy "users can read own referral code" on public.referral_codes using ((select auth.uid()) = user_id);
alter policy memory_own on public.memory_embeddings using ((select auth.uid()) = user_id);
alter policy docs_own on public.user_documents using ((select auth.uid()) = user_id);
alter policy chunks_own on public.document_chunks using ((select auth.uid()) = user_id);
alter policy tasks_own on public.agent_tasks using ((select auth.uid()) = user_id);
alter policy steps_own on public.agent_task_steps using (
  exists (select 1 from public.agent_tasks
          where agent_tasks.id = agent_task_steps.task_id
            and agent_tasks.user_id = (select auth.uid())));
alter policy routines_own on public.user_routines using ((select auth.uid()) = user_id);
alter policy integrations_own on public.user_integrations using ((select auth.uid()) = user_id);
alter policy referral_events_select_own on public.referral_events using (
  referrer_user_id = (select auth.uid()) or referee_user_id = (select auth.uid()));
alter policy deletion_receipts_select_own on public.deletion_receipts using ((select auth.uid()) = user_id);

create index if not exists agent_task_steps_task_id_idx      on public.agent_task_steps (task_id);
create index if not exists agent_tasks_user_id_idx           on public.agent_tasks (user_id);
create index if not exists credit_ledger_team_id_idx         on public.credit_ledger (team_id);
create index if not exists deletion_receipts_user_id_idx     on public.deletion_receipts (user_id);
create index if not exists document_chunks_document_id_idx   on public.document_chunks (document_id);
create index if not exists generation_receipts_user_id_idx   on public.generation_receipts (user_id);
create index if not exists profiles_team_id_idx              on public.profiles (team_id);
create index if not exists referral_events_referrer_idx      on public.referral_events (referrer_user_id);
create index if not exists routine_run_log_user_id_idx       on public.routine_run_log (user_id);
create index if not exists teams_owner_id_idx                on public.teams (owner_id);
create index if not exists user_documents_user_id_idx        on public.user_documents (user_id);
create index if not exists user_routines_forked_from_idx     on public.user_routines (forked_from);
create index if not exists user_routines_user_id_idx         on public.user_routines (user_id);
