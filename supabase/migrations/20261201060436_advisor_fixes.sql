-- maply day-1 schema, part 7: fixes for the Supabase security advisor.
--
-- 0028/0029 (SECURITY DEFINER function executable by anon/authenticated in an exposed schema):
-- the RPCs stay callable, but the privileged bodies move to the unexposed `private` schema and
-- public.* becomes a thin SECURITY INVOKER wrapper. ALTER ... SET SCHEMA keeps each body's
-- exact grants (authenticated, or anon + authenticated for the share page), so the REST
-- surface and contracts are unchanged while nothing SECURITY DEFINER is reachable directly
-- through /rest/v1/rpc.
-- 0008 (RLS enabled, no policy) on private.credit_testers: add an explicit deny-all policy.

alter function public.grant_signup_credits() set schema private;
alter function public.spend_credits(integer, text) set schema private;
alter function public.test_grant_credits(integer, text) set schema private;
alter function public.get_share(text) set schema private;
alter function public.record_view(text, jsonb) set schema private;

create function public.grant_signup_credits()
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.grant_signup_credits(); $$;

create function public.spend_credits(p_amount integer, p_reason text)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.spend_credits(p_amount, p_reason); $$;

create function public.test_grant_credits(p_amount integer, p_reason text default 'pack:test')
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$ select private.test_grant_credits(p_amount, p_reason); $$;

create function public.get_share(p_token text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$ select private.get_share(p_token); $$;

create function public.record_view(p_token text, p_payload jsonb default '{}'::jsonb)
returns uuid
language sql
volatile
security invoker
set search_path = ''
as $$ select private.record_view(p_token, p_payload); $$;

comment on function public.grant_signup_credits() is 'Idempotent +30 welcome credits. Returns {granted, balance}.';
comment on function public.spend_credits(integer, text) is 'Atomic spend; reason service:<id>, amount must equal credit_prices. Returns {ok, balance, entry_id?, error?}.';
comment on function public.test_grant_credits(integer, text) is 'Mock pack purchase for allowlisted @maply.test accounts only. Returns {ok, balance}.';
comment on function public.get_share(text) is 'Public share page payload for a token, or null (unknown/revoked/expired).';
comment on function public.record_view(text, jsonb) is 'Start (no view_id) or update (view_id) a view of a share link. Returns view id or null.';
comment on function public.my_credit_balance() is 'Caller''s credit balance (0 when no ledger rows).';
comment on function public.refund_credits(bigint, uuid) is 'service_role only: refund one prior spend of p_owner, once.';

revoke all on function public.grant_signup_credits() from public, anon, authenticated, service_role;
revoke all on function public.spend_credits(integer, text) from public, anon, authenticated, service_role;
revoke all on function public.test_grant_credits(integer, text) from public, anon, authenticated, service_role;
revoke all on function public.get_share(text) from public, anon, authenticated, service_role;
revoke all on function public.record_view(text, jsonb) from public, anon, authenticated, service_role;

grant execute on function public.grant_signup_credits() to authenticated;
grant execute on function public.spend_credits(integer, text) to authenticated;
grant execute on function public.test_grant_credits(integer, text) to authenticated;
grant execute on function public.get_share(text) to anon, authenticated, service_role;
grant execute on function public.record_view(text, jsonb) to anon, authenticated, service_role;

-- private.credit_testers: explicit "no API access" (admin edits it in the SQL editor as postgres).
revoke all on table private.credit_testers from public, anon, authenticated;
create policy "credit_testers: no api access" on private.credit_testers
  as restrictive for all to anon, authenticated
  using (false) with check (false);
