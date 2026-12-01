-- maply day-1 schema, part 2: credits.
--
-- credit_ledger is append-only from the client's point of view: users can SELECT their own
-- rows; every write goes through a SECURITY DEFINER function that serialises per user by
-- locking the user's profiles row (SELECT ... FOR UPDATE), so two concurrent spends can never
-- both pass the balance check (PostgREST runs RPCs in READ COMMITTED; after the lock is
-- granted the next statement sees the other transaction's committed ledger row).
--
-- Contracts:
--   grant_signup_credits()                      authenticated  idempotent, +30 once per user
--   spend_credits(p_amount int, p_reason text)  authenticated  reason 'service:<id>', amount must
--                                                              equal credit_prices; no overdraft
--   my_credit_balance()                         authenticated  own balance (0 if no rows)
--   test_grant_credits(p_amount int, p_reason)  authenticated  ONLY allowlisted @maply.test users
--   refund_credits(p_spend_id bigint, p_owner)  service_role   refund one prior spend, once
--   private.admin_grant_credits(...)            SQL editor only (pilot top-ups, no payments yet)

-- Service prices, readable by everyone. Must match SERVICES in apps/web/lib/services.ts
-- (+ the studio's 1-credit AI edit). Changing a price = a new migration.
create table public.credit_prices (
  service text primary key check (service ~ '^[a-z0-9-]{1,32}$'),
  credits integer not null check (credits > 0 and credits <= 10000)
);
insert into public.credit_prices (service, credits) values
  ('layout', 20), ('facing', 5), ('map', 10), ('studio3d', 50), ('interior3d', 40), ('onepager', 10), ('ai-edit', 1);

alter table public.credit_prices enable row level security;
create policy "credit_prices: public read" on public.credit_prices
  for select to anon, authenticated using (true);
revoke all on table public.credit_prices from anon, authenticated;
grant select on table public.credit_prices to anon, authenticated;

create table public.credit_ledger (
  id     bigint generated always as identity primary key,
  owner  uuid not null references auth.users (id) on delete cascade,
  delta  integer not null check (delta <> 0 and delta between -100000 and 100000),
  reason text not null check (reason ~ '^[a-z]+:[a-z0-9:_-]{1,64}$'),
  ref_id bigint references public.credit_ledger (id) on delete cascade,
  ts     timestamptz not null default now(),
  constraint credit_ledger_refund_shape check ((ref_id is null) = (reason !~ '^refund:'))
);
comment on table public.credit_ledger is 'Append-only credit ledger. Writes only via SECURITY DEFINER RPCs. reason: grant:signup | service:<id> | refund:service:<id> | pack:<id> | admin:<note>.';

create index credit_ledger_owner_ts_idx on public.credit_ledger (owner, ts desc);
create unique index credit_ledger_one_signup_grant on public.credit_ledger (owner) where reason = 'grant:signup';
create unique index credit_ledger_one_refund_per_spend on public.credit_ledger (ref_id) where ref_id is not null;

alter table public.credit_ledger enable row level security;
create policy "credit_ledger: owner reads" on public.credit_ledger
  for select to authenticated using (owner = (select auth.uid()));
revoke all on table public.credit_ledger from anon, authenticated;
grant select on table public.credit_ledger to authenticated;

-- Balance per owner. security_invoker => RLS of credit_ledger applies (users see only their own row).
create view public.credit_balances with (security_invoker = true) as
  select owner, sum(delta)::integer as balance, count(*)::integer as entries, max(ts) as last_ts
  from public.credit_ledger
  group by owner;
revoke all on table public.credit_balances from anon, authenticated;
grant select on table public.credit_balances to authenticated;

-- ---------------------------------------------------------------------------------------
-- internal helpers (not exposed: schema private, no grants to anon/authenticated)
-- ---------------------------------------------------------------------------------------
create or replace function private.lock_credit_account(p_owner uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.profiles where id = p_owner for update;
  if not found then
    raise exception 'no profile for user' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function private.credit_balance_of(p_owner uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(delta), 0)::integer from public.credit_ledger where owner = p_owner;
$$;

-- Allowlist for test_grant_credits. Rows are added by an admin in the SQL editor only.
create table private.credit_testers (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table private.credit_testers enable row level security; -- no policies: invisible to API roles

-- Pilot top-up from the SQL editor (no payments yet): select private.admin_grant_credits('<uid>', 200, 'admin:pilot');
create or replace function private.admin_grant_credits(p_owner uuid, p_amount integer, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_amount is null or p_amount = 0 or abs(p_amount) > 100000 then
    raise exception 'amount must be non-zero and at most 100000' using errcode = '22023';
  end if;
  if p_reason is null or p_reason !~ '^(admin|pack):[a-z0-9_-]{1,32}$' then
    raise exception 'reason must look like admin:<note> or pack:<id>' using errcode = '22023';
  end if;
  perform private.lock_credit_account(p_owner);
  if private.credit_balance_of(p_owner) + p_amount < 0 then
    raise exception 'balance would go negative' using errcode = '22023';
  end if;
  insert into public.credit_ledger (owner, delta, reason) values (p_owner, p_amount, p_reason);
  return private.credit_balance_of(p_owner);
end;
$$;

revoke all on function private.lock_credit_account(uuid) from public, anon, authenticated;
revoke all on function private.credit_balance_of(uuid) from public, anon, authenticated;
revoke all on function private.admin_grant_credits(uuid, integer, text) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------------------

-- Free credits on signup (FREE_CREDITS = 30 in apps/web/lib/store.ts). Idempotent: the partial
-- unique index allows exactly one grant:signup row per user. Anonymous-auth users get nothing.
create or replace function public.grant_signup_credits()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_inserted integer;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'anonymous sessions do not receive credits' using errcode = '42501';
  end if;
  perform private.lock_credit_account(v_uid);
  insert into public.credit_ledger (owner, delta, reason)
  values (v_uid, 30, 'grant:signup')
  on conflict (owner) where reason = 'grant:signup' do nothing;
  get diagnostics v_inserted = row_count;
  return jsonb_build_object('granted', v_inserted = 1, 'balance', private.credit_balance_of(v_uid));
end;
$$;

-- Atomic spend. Bad input raises (22023); a short balance is a normal outcome:
--   { ok: true,  balance: <new>, entry_id: <ledger id> }
--   { ok: false, balance: <current>, error: 'insufficient_credits' }
create or replace function public.spend_credits(p_amount integer, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_price   integer;
  v_balance integer;
  v_id      bigint;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000 then
    raise exception 'amount must be a positive integer (max 10000)' using errcode = '22023';
  end if;
  if p_reason is null or p_reason !~ '^service:[a-z0-9-]{1,32}$' then
    raise exception 'reason must be service:<id>' using errcode = '22023';
  end if;
  select credits into v_price from public.credit_prices where service = substr(p_reason, 9);
  if not found then
    raise exception 'unknown service' using errcode = '22023';
  end if;
  if v_price <> p_amount then
    raise exception 'amount does not match the price of this service' using errcode = '22023';
  end if;

  perform private.lock_credit_account(v_uid);
  v_balance := private.credit_balance_of(v_uid);
  if v_balance < p_amount then
    return jsonb_build_object('ok', false, 'balance', v_balance, 'error', 'insufficient_credits');
  end if;
  insert into public.credit_ledger (owner, delta, reason)
  values (v_uid, -p_amount, p_reason)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'balance', v_balance - p_amount, 'entry_id', v_id);
end;
$$;

-- Own balance (SECURITY INVOKER: RLS limits the sum to the caller's rows).
create or replace function public.my_credit_balance()
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(delta), 0)::integer from public.credit_ledger where owner = (select auth.uid());
$$;

-- Refund of one prior spend of the same user, at most once (unique index on ref_id).
-- Granted to service_role ONLY: if signed-in users could call it, spend + refund would make
-- every service free. Server routes (holding the secret key, later) call it when a job fails.
create or replace function public.refund_credits(p_spend_id bigint, p_owner uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_spend public.credit_ledger%rowtype;
  v_id    bigint;
begin
  if p_spend_id is null or p_owner is null then
    raise exception 'spend id and owner are required' using errcode = '22023';
  end if;
  perform private.lock_credit_account(p_owner);
  select * into v_spend from public.credit_ledger where id = p_spend_id and owner = p_owner;
  if not found or v_spend.delta >= 0 or v_spend.reason !~ '^service:' then
    raise exception 'not a spend of this user' using errcode = '22023';
  end if;
  insert into public.credit_ledger (owner, delta, reason, ref_id)
  values (p_owner, -v_spend.delta, 'refund:' || v_spend.reason, v_spend.id)
  on conflict (ref_id) where ref_id is not null do nothing
  returning id into v_id;
  return jsonb_build_object('refunded', v_id is not null, 'entry_id', v_id, 'balance', private.credit_balance_of(p_owner));
end;
$$;

-- Mock "buy pack" for automated tests / demo accounts. Refuses unless the caller is BOTH
-- allowlisted in private.credit_testers (SQL editor only) AND has a confirmed @maply.test
-- email in auth.users (not the JWT). Capped at 2000 per call and 10000 per rolling 24h.
-- Real brokers: buying stays mocked in the UI until payments exist (top up with admin_grant_credits).
create or replace function public.test_grant_credits(p_amount integer, p_reason text default 'pack:test')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_ok    boolean;
  v_today integer;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select exists (
    select 1
    from auth.users u
    join private.credit_testers t on t.user_id = u.id
    where u.id = v_uid
      and lower(u.email) like '%@maply.test'
      and u.email_confirmed_at is not null
  ) into v_ok;
  if not v_ok then
    raise exception 'test credits are only available to allowlisted test accounts' using errcode = '42501';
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

revoke all on function public.grant_signup_credits() from public, anon, authenticated, service_role;
revoke all on function public.spend_credits(integer, text) from public, anon, authenticated, service_role;
revoke all on function public.my_credit_balance() from public, anon, authenticated, service_role;
revoke all on function public.refund_credits(bigint, uuid) from public, anon, authenticated, service_role;
revoke all on function public.test_grant_credits(integer, text) from public, anon, authenticated, service_role;

grant execute on function public.grant_signup_credits() to authenticated;
grant execute on function public.spend_credits(integer, text) to authenticated;
grant execute on function public.my_credit_balance() to authenticated;
grant execute on function public.test_grant_credits(integer, text) to authenticated;
grant execute on function public.refund_credits(bigint, uuid) to service_role;
