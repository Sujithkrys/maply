-- maply day-1 schema, part 1: private helper schema, profiles, branding, signup trigger.
--
-- Security model (applies to every migration in this folder):
--   * The browser only ever holds the publishable key + the signed-in user's JWT.
--   * Every table has RLS enabled with explicit per-action policies; table privileges are
--     revoked from anon/authenticated first and then granted back per column where needed.
--   * Anything that must bypass RLS is a SECURITY DEFINER function with `search_path = ''`,
--     fully qualified names, EXECUTE revoked from PUBLIC and granted to the exact roles.
--   * Internal helpers live in schema `private`, which PostgREST does not expose.

create schema if not exists private;
revoke all on schema private from public;
-- anon/authenticated need USAGE only so RLS policies and column defaults can call the few
-- helpers that are explicitly granted to them below; nothing in `private` is an RPC.
grant usage on schema private to anon, authenticated, service_role;

-- updated_at maintenance (SECURITY INVOKER; only touches NEW)
create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.touch_updated_at() from public;

-- ---------------------------------------------------------------------------------------
-- profiles: one row per auth user, created by trigger on signup. Email stays in auth.users.
-- ---------------------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  name          text not null default '' check (char_length(name) <= 120),
  agency        text not null default '' check (char_length(agency) <= 120),
  phone         text check (phone is null or phone ~ '^[+0-9 ()-]{0,20}$'),
  rera_agent_no text check (rera_agent_no is null or char_length(rera_agent_no) <= 40),
  locale        text not null default 'en' check (locale ~ '^[a-z]{2,3}$'),
  theme         text not null default 'light' check (theme in ('light', 'dark')),
  onboarded     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.profiles is 'Broker profile (1:1 with auth.users). name/agency/phone/rera_agent_no are shown on public share pages via get_share().';

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

alter table public.profiles enable row level security;

create policy "profiles: owner reads" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: owner updates" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- no insert policy (rows come from the signup trigger); no delete policy (cascade from auth.users)

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (name, agency, phone, rera_agent_no, locale, theme, onboarded) on table public.profiles to authenticated;

-- ---------------------------------------------------------------------------------------
-- branding: mirrors the client store's Branding (color, photo initials, logoText, whatsapp,
-- reraExpiry, outputLocale, showDeveloperName) plus logo_path (storage) and tagline.
-- ---------------------------------------------------------------------------------------
create table public.branding (
  owner               uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  color               text not null default '#0F766E' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  photo               text check (photo is null or char_length(photo) <= 3),
  logo_text           text check (logo_text is null or char_length(logo_text) <= 6),
  logo_path           text check (
                        logo_path is null
                        or (char_length(logo_path) <= 300 and split_part(logo_path, '/', 1) = owner::text and logo_path !~ '\.\.')
                      ),
  tagline             text check (tagline is null or char_length(tagline) <= 120),
  whatsapp            text check (whatsapp is null or whatsapp ~ '^[+0-9 ()-]{0,20}$'),
  rera_expiry         date,
  output_locale       text not null default 'en' check (output_locale ~ '^[a-z]{2,3}$'),
  show_developer_name boolean not null default false,
  updated_at          timestamptz not null default now()
);
comment on table public.branding is 'Broker branding applied to outputs and the public share page. logo_path is an object path in bucket uploads under <owner>/.';
comment on column public.branding.photo is 'Initials shown in the broker avatar (max 3 chars), as in the client store.';

create index branding_logo_path_idx on public.branding (logo_path) where logo_path is not null;

create trigger branding_touch before insert or update on public.branding
  for each row execute function private.touch_updated_at();

alter table public.branding enable row level security;

create policy "branding: owner reads" on public.branding
  for select to authenticated using (owner = (select auth.uid()));
create policy "branding: owner inserts" on public.branding
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "branding: owner updates" on public.branding
  for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

revoke all on table public.branding from anon, authenticated;
grant select on table public.branding to authenticated;
grant insert (owner, color, photo, logo_text, logo_path, tagline, whatsapp, rera_expiry, output_locale, show_developer_name)
  on table public.branding to authenticated;
-- owner included so supabase-js upsert() works; WITH CHECK pins it to the caller.
grant update (owner, color, photo, logo_text, logo_path, tagline, whatsapp, rera_expiry, output_locale, show_developer_name)
  on table public.branding to authenticated;

-- ---------------------------------------------------------------------------------------
-- signup trigger: profile + default branding row. Copies name/agency (and a valid locale)
-- from raw_user_meta_data, i.e. supabase.auth.signUp({ options: { data: { name, agency } } }).
-- ---------------------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m   jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  loc text  := m ->> 'locale';
begin
  if loc is null or loc !~ '^[a-z]{2,3}$' then
    loc := 'en';
  end if;
  insert into public.profiles (id, name, agency, locale)
  values (
    new.id,
    left(btrim(coalesce(m ->> 'name', m ->> 'full_name', '')), 120),
    left(btrim(coalesce(m ->> 'agency', '')), 120),
    loc
  )
  on conflict (id) do nothing;
  insert into public.branding (owner, output_locale) values (new.id, loc)
  on conflict (owner) do nothing;
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
