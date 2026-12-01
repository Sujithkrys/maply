-- maply hardening, part 4: the +30 welcome credits are granted once per mailbox, not once per
-- account, and the mock pack purchase refuses quietly.
--
-- grant_signup_credits():
--   * reads the email and its confirmation from auth.users (not the JWT); unconfirmed or
--     email-less accounts get nothing yet ({granted:false, reason:'unconfirmed'})
--   * normalises the address: lowercase, "+tag" removed, and for gmail.com / googlemail.com
--     dots removed and the domain unified, so aliases of one inbox count as one
--   * keeps only a SHA-256 hash of that normalised address in private.signup_grants (no
--     plain email; DPDP minimal data). The row survives account deletion (user_id is set
--     null), so delete + sign up again does not grant twice.
--   * a second account on the same inbox gets {granted:false, reason:'email_used'}
-- Captcha at sign-up is an Auth dashboard setting (see README); the app passes captchaToken
-- when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set.
--
-- test_grant_credits(): a caller who is not an allowlisted test account now gets
-- {ok:false, error:'not_allowed'} instead of an HTTP 403, and can_test_grant() lets the UI
-- decide before showing a checkout.

create table private.signup_grants (
  email_hash text primary key check (email_hash ~ '^[0-9a-f]{64}$'),
  user_id    uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now()
);
comment on table private.signup_grants is 'One welcome grant per normalised email (sha256 hex only, no plain address).';
alter table private.signup_grants enable row level security;
revoke all on table private.signup_grants from public, anon, authenticated;
create policy "signup_grants: no api access" on private.signup_grants
  as restrictive for all to anon, authenticated
  using (false) with check (false);
create index signup_grants_user_idx on private.signup_grants (user_id);

create or replace function private.email_grant_key(p_email text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v      text := lower(btrim(coalesce(p_email, '')));
  v_at   integer;
  v_loc  text;
  v_dom  text;
begin
  v_at := length(v) - strpos(reverse(v), '@') + 1;
  if strpos(v, '@') = 0 or v_at <= 1 or v_at >= length(v) then
    return null;
  end if;
  v_loc := substr(v, 1, v_at - 1);
  v_dom := substr(v, v_at + 1);
  v_loc := split_part(v_loc, '+', 1);
  if v_dom in ('gmail.com', 'googlemail.com') then
    v_loc := replace(v_loc, '.', '');
    v_dom := 'gmail.com';
  end if;
  if v_loc = '' then
    return null;
  end if;
  return encode(extensions.digest(v_loc || '@' || v_dom, 'sha256'), 'hex');
end;
$$;
revoke all on function private.email_grant_key(text) from public, anon, authenticated, service_role;

-- register the accounts that already received the grant
insert into private.signup_grants (email_hash, user_id, granted_at)
select distinct on (k) k, u.id, l.ts
from public.credit_ledger l
join auth.users u on u.id = l.owner
cross join lateral (select private.email_grant_key(u.email) as k) x
where l.reason = 'grant:signup' and x.k is not null
order by k, l.ts
on conflict (email_hash) do nothing;

create or replace function private.grant_signup_credits()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_email    text;
  v_conf     timestamptz;
  v_key      text;
  v_holder   uuid;
  v_inserted integer;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'anonymous sessions do not receive credits' using errcode = '42501';
  end if;
  perform private.lock_credit_account(v_uid);

  if exists (select 1 from public.credit_ledger where owner = v_uid and reason = 'grant:signup') then
    return jsonb_build_object('granted', false, 'balance', private.credit_balance_of(v_uid));
  end if;

  select email, email_confirmed_at into v_email, v_conf from auth.users where id = v_uid;
  v_key := private.email_grant_key(v_email);
  if v_key is null or v_conf is null then
    return jsonb_build_object('granted', false, 'reason', 'unconfirmed', 'balance', private.credit_balance_of(v_uid));
  end if;

  -- serialise per mailbox (two accounts on one inbox signing in at the same moment)
  perform pg_advisory_xact_lock(hashtextextended('maply.signup_grant:' || v_key, 0));
  select user_id into v_holder from private.signup_grants where email_hash = v_key;
  if found and v_holder is distinct from v_uid then
    return jsonb_build_object('granted', false, 'reason', 'email_used', 'balance', private.credit_balance_of(v_uid));
  end if;
  insert into private.signup_grants (email_hash, user_id) values (v_key, v_uid)
  on conflict (email_hash) do nothing;

  insert into public.credit_ledger (owner, delta, reason)
  values (v_uid, 30, 'grant:signup')
  on conflict (owner) where reason = 'grant:signup' do nothing;
  get diagnostics v_inserted = row_count;
  return jsonb_build_object('granted', v_inserted = 1, 'balance', private.credit_balance_of(v_uid));
end;
$$;

create or replace function private.is_credit_tester(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join private.credit_testers t on t.user_id = u.id
    where u.id = p_uid
      and lower(u.email) like '%@maply.test'
      and u.email_confirmed_at is not null
  );
$$;
revoke all on function private.is_credit_tester(uuid) from public, anon, authenticated, service_role;

create or replace function private.can_test_grant()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and private.is_credit_tester((select auth.uid()));
$$;
revoke all on function private.can_test_grant() from public, anon, authenticated, service_role;
grant execute on function private.can_test_grant() to authenticated;

create function public.can_test_grant()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$ select private.can_test_grant(); $$;
comment on function public.can_test_grant() is 'true when the caller may use test_grant_credits (allowlisted @maply.test account).';
revoke all on function public.can_test_grant() from public, anon, authenticated, service_role;
grant execute on function public.can_test_grant() to authenticated;

create or replace function private.test_grant_credits(p_amount integer, p_reason text default 'pack:test')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_today integer;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if not private.is_credit_tester(v_uid) then
    return jsonb_build_object('ok', false, 'error', 'not_allowed', 'balance', private.credit_balance_of(v_uid));
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 2000 then
    raise exception 'amount must be between 1 and 2000' using errcode = '22023';
  end if;
  if p_reason is null or p_reason !~ '^pack:[a-z0-9-]{1,32}$' then
    raise exception 'reason must be pack:<id>' using errcode = '22023';
  end if;
  perform private.lock_credit_account(v_uid);
  select coalesce(sum(delta), 0)::integer into v_today
  from public.credit_ledger
  where owner = v_uid and reason like 'pack:%' and ts > now() - interval '24 hours';
  if v_today + p_amount > 10000 then
    raise exception 'daily test grant limit reached' using errcode = '22023';
  end if;
  insert into public.credit_ledger (owner, delta, reason) values (v_uid, p_amount, p_reason);
  return jsonb_build_object('ok', true, 'balance', private.credit_balance_of(v_uid));
end;
$$;

comment on function public.grant_signup_credits() is 'Idempotent +30 welcome credits, once per confirmed, normalised email. Returns {granted, balance, reason?}.';
comment on function public.test_grant_credits(integer, text) is 'Mock pack purchase for allowlisted @maply.test accounts only. Returns {ok, balance, error?:not_allowed}.';
