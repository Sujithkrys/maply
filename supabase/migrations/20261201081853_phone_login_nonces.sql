-- Phone sign-in (phone.email): each phone.email access token may sign someone in once.
-- Written only by the phone-login Edge Function with the service role; no API access otherwise.
create table public.phone_login_nonces (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  user_id    uuid references auth.users (id) on delete cascade,
  used_at    timestamptz not null default now()
);
comment on table public.phone_login_nonces is 'sha256 of each phone.email access token already used for sign-in (replay guard). Service role only.';
alter table public.phone_login_nonces enable row level security;
revoke all on table public.phone_login_nonces from public, anon, authenticated;
create policy "phone_login_nonces: no client access" on public.phone_login_nonces
  as restrictive for all to anon, authenticated using (false) with check (false);
create index phone_login_nonces_user_idx on public.phone_login_nonces (user_id);
