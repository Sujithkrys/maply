-- maply day-1 schema, part 4: client share links ("Unit Room", /s/<token>) and view tracking.
--
-- Owners manage their links through RLS. Anonymous visitors never touch the tables: they call
--   get_share(p_token text) -> jsonb | null
--   record_view(p_token text, p_payload jsonb) -> uuid | null
-- Both are SECURITY DEFINER and look up exactly one link by its unguessable token, so nobody
-- can list or enumerate links or views. Client phone numbers (DPDP: minimal data) and the
-- broker's private note are never returned to visitors.

create table public.share_links (
  -- 9 random bytes -> 12 url-safe chars (72 bits). Not client-settable (no INSERT grant on token).
  token        text primary key
               default translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/', '-_')
               check (token ~ '^[A-Za-z0-9_-]{8,64}$'),
  owner        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_name  text not null check (char_length(btrim(client_name)) between 1 and 80),
  client_phone text check (client_phone is null or client_phone ~ '^[+0-9 ()-]{6,20}$'),
  locale       text not null default 'en' check (locale ~ '^[a-z]{2,3}$'),
  unit_ids     text[] not null check (
                 cardinality(unit_ids) between 1 and 20
                 and array_position(unit_ids, null) is null
                 and char_length(array_to_string(unit_ids, ',')) <= 2400
               ),
  note         text check (note is null or char_length(note) <= 500),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz,
  revoked      boolean not null default false
);
comment on table public.share_links is 'Client share links. client_phone and note are broker-private (never returned by get_share).';
comment on column public.share_links.note is 'Broker-private note about this client/link. Not shown on the public page.';

create index share_links_owner_created_idx on public.share_links (owner, created_at desc);

alter table public.share_links enable row level security;
create policy "share_links: owner reads" on public.share_links
  for select to authenticated using (owner = (select auth.uid()));
create policy "share_links: owner inserts" on public.share_links
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "share_links: owner updates" on public.share_links
  for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "share_links: owner deletes" on public.share_links
  for delete to authenticated using (owner = (select auth.uid()));

revoke all on table public.share_links from anon, authenticated;
grant select, delete on table public.share_links to authenticated;
grant insert (client_name, client_phone, locale, unit_ids, note, expires_at) on table public.share_links to authenticated;
grant update (client_name, client_phone, locale, unit_ids, note, expires_at, revoked) on table public.share_links to authenticated;

create table public.link_views (
  id          uuid primary key default gen_random_uuid(),
  token       text not null references public.share_links (token) on delete cascade,
  -- denormalised from share_links.owner by record_view(), so RLS is a plain equality
  owner       uuid not null references auth.users (id) on delete cascade,
  ts          timestamptz not null default now(),
  sections    text[] not null default '{}' check (cardinality(sections) <= 20),
  duration_ms integer not null default 0 check (duration_ms between 0 and 21600000),
  device      text check (device is null or device in ('mobile', 'tablet', 'desktop', 'other')),
  updated_at  timestamptz not null default now()
);
comment on table public.link_views is 'One row per page load of a share link. Written only by record_view().';

create index link_views_token_ts_idx on public.link_views (token, ts desc);
create index link_views_owner_ts_idx on public.link_views (owner, ts desc);

alter table public.link_views enable row level security;
create policy "link_views: owner reads" on public.link_views
  for select to authenticated using (owner = (select auth.uid()));
create policy "link_views: owner deletes" on public.link_views
  for delete to authenticated using (owner = (select auth.uid()));

revoke all on table public.link_views from anon, authenticated;
grant select, delete on table public.link_views to authenticated;

-- ---------------------------------------------------------------------------------------
-- get_share(token): what the public client page needs, or null when the token is unknown,
-- revoked or expired (the page shows "link not found" for all three; no oracle).
-- {
--   token, client_name, locale, unit_ids[], created_at, expires_at,
--   broker: { name, agency, phone, rera_agent_no,
--             branding: { color, photo, logo_text, logo_path, tagline, whatsapp,
--                         rera_expiry, output_locale, show_developer_name } | null }
-- }
-- ---------------------------------------------------------------------------------------
create or replace function public.get_share(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{8,64}$' then
    return null;
  end if;
  select jsonb_build_object(
           'token', l.token,
           'client_name', l.client_name,
           'locale', l.locale,
           'unit_ids', to_jsonb(l.unit_ids),
           'created_at', l.created_at,
           'expires_at', l.expires_at,
           'broker', jsonb_build_object(
             'name', p.name,
             'agency', p.agency,
             'phone', p.phone,
             'rera_agent_no', p.rera_agent_no,
             'branding', case when b.owner is null then null else jsonb_build_object(
               'color', b.color,
               'photo', b.photo,
               'logo_text', b.logo_text,
               'logo_path', b.logo_path,
               'tagline', b.tagline,
               'whatsapp', b.whatsapp,
               'rera_expiry', b.rera_expiry,
               'output_locale', b.output_locale,
               'show_developer_name', b.show_developer_name
             ) end
           )
         )
    into v
  from public.share_links l
  join public.profiles p on p.id = l.owner
  left join public.branding b on b.owner = l.owner
  where l.token = p_token
    and not l.revoked
    and (l.expires_at is null or l.expires_at > now());
  return v;
end;
$$;

-- ---------------------------------------------------------------------------------------
-- record_view(token, payload): start or update one view.
--   payload (max 2 KB JSON object, unknown keys ignored):
--     view_id     uuid    optional; present = update that view (same token, < 12 h old)
--     duration_ms number  clamped to 0..21600000; on update only ever grows
--     sections    text[]  <= 20 items, each ^[a-z0-9-]{1,24}$; on update merged (distinct, max 20)
--     device      text    mobile | tablet | desktop | other (anything else -> other)
--   returns the view id, or null when the link is unknown/revoked/expired, the view to update
--   is not found, or a rate limit hit (10 new views per token per minute, 300 per day).
--   Invalid payloads raise 22023.
-- ---------------------------------------------------------------------------------------
create or replace function public.record_view(p_token text, p_payload jsonb default '{}'::jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_payload jsonb := coalesce(p_payload, '{}'::jsonb);
  v_owner   uuid;
  v_id      uuid;
  v_secs    text[] := '{}';
  v_dur     integer := 0;
  v_dev     text;
  v_recent  integer;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{8,64}$' then
    return null;
  end if;
  if jsonb_typeof(v_payload) <> 'object' or octet_length(v_payload::text) > 2048 then
    raise exception 'payload must be a JSON object of at most 2 KB' using errcode = '22023';
  end if;

  if v_payload ? 'sections' then
    if jsonb_typeof(v_payload -> 'sections') <> 'array' or jsonb_array_length(v_payload -> 'sections') > 20 then
      raise exception 'sections must be an array of at most 20 items' using errcode = '22023';
    end if;
    if exists (
      select 1 from jsonb_array_elements(v_payload -> 'sections') e
      where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ '^[a-z0-9-]{1,24}$'
    ) then
      raise exception 'invalid section name' using errcode = '22023';
    end if;
    select coalesce(array_agg(distinct s order by s), '{}') into v_secs
    from jsonb_array_elements_text(v_payload -> 'sections') s;
  end if;

  if v_payload ? 'duration_ms' then
    if jsonb_typeof(v_payload -> 'duration_ms') <> 'number' then
      raise exception 'duration_ms must be a number' using errcode = '22023';
    end if;
    v_dur := least(greatest((v_payload ->> 'duration_ms')::numeric, 0), 21600000)::integer;
  end if;

  if v_payload ? 'device' then
    v_dev := case when v_payload ->> 'device' in ('mobile', 'tablet', 'desktop') then v_payload ->> 'device' else 'other' end;
  end if;

  select owner into v_owner
  from public.share_links
  where token = p_token and not revoked and (expires_at is null or expires_at > now());
  if not found then
    return null;
  end if;

  if v_payload ? 'view_id' then
    if (v_payload ->> 'view_id') !~ '^[0-9a-fA-F-]{36}$' then
      raise exception 'invalid view_id' using errcode = '22023';
    end if;
    update public.link_views w
       set duration_ms = greatest(w.duration_ms, v_dur),
           sections = (select coalesce((array_agg(distinct s order by s))[1:20], '{}')
                         from unnest(w.sections || v_secs) s),
           device = coalesce(w.device, v_dev),
           updated_at = now()
     where w.id = (v_payload ->> 'view_id')::uuid
       and w.token = p_token
       and w.ts > now() - interval '12 hours'
    returning w.id into v_id;
    return v_id;
  end if;

  -- serialise new views per token so the rate limits hold under concurrency
  perform pg_advisory_xact_lock(hashtextextended('maply.record_view:' || p_token, 0));
  select count(*) into v_recent from public.link_views
   where token = p_token and ts > now() - interval '1 minute';
  if v_recent >= 10 then
    return null;
  end if;
  select count(*) into v_recent from public.link_views
   where token = p_token and ts > now() - interval '1 day';
  if v_recent >= 300 then
    return null;
  end if;

  insert into public.link_views (token, owner, sections, duration_ms, device)
  values (p_token, v_owner, v_secs, v_dur, v_dev)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.get_share(text) from public, anon, authenticated, service_role;
revoke all on function public.record_view(text, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.get_share(text) to anon, authenticated, service_role;
grant execute on function public.record_view(text, jsonb) to anon, authenticated, service_role;
