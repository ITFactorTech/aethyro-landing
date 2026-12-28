-- Team invite consent (2026-12-28 draft): invite no longer adds a member
-- directly. Owner creates a pending invite; only the invitee can accept
-- (team-manage accept/decline), so nobody's purchases can be pooled into
-- a team they never agreed to join. Additive only; deploy before/with the
-- updated team-manage function.
CREATE TABLE public.team_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  invitee_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days',
  responded_at timestamptz
);
-- One live invite per team+invitee; re-invite after decline/expiry is a
-- new row (expired rows stay 'pending' but fail the expiry check).
CREATE UNIQUE INDEX team_invites_one_pending
  ON public.team_invites (team_id, invitee_user_id) WHERE status = 'pending';
CREATE INDEX team_invites_invitee_pending
  ON public.team_invites (invitee_user_id) WHERE status = 'pending';

-- Service-role only, like every other team mutation: RLS on, no policies,
-- no client grants. team-manage is the sole reader/writer.
ALTER TABLE public.team_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.team_invites FROM PUBLIC, anon, authenticated;
