-- maply hardening, part 3: record_view() can no longer be used to rewrite view analytics.
--
-- Changes to private.record_view (public.record_view stays the same thin invoker wrapper):
--   view_id    must be a real UUID (strict regex), else 22023 (was 22P02 for 36 hyphens)
--   sections   only the Unit Room's known sections are kept (3d, compliance, cost, facts, layout,
--              map, plansheet, vastu); other well-formed names are ignored
--   updates    accepted at most once per 5 seconds per view (else null), and duration can never
--              exceed the wall-clock age of the view + 30 s
--   new views  besides 10/min and 300/day per token, at most 3000 per day across all of one
--              broker's links (serialised per broker), so a forwarded link cannot flood the
--              broker's Links page or the database

create or replace function private.record_view(p_token text, p_payload jsonb default '{}'::jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_known   constant text[] := array['3d', 'compliance', 'cost', 'facts', 'layout', 'map', 'plansheet', 'vastu'];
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
    from jsonb_array_elements_text(v_payload -> 'sections') s
    where s = any (c_known);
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

  if v_payload ? 'view_id' then
    if jsonb_typeof(v_payload -> 'view_id') <> 'string'
       or (v_payload ->> 'view_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'invalid view_id' using errcode = '22023';
    end if;
  end if;

  select owner into v_owner
  from public.share_links
  where token = p_token and not revoked and (expires_at is null or expires_at > now());
  if not found then
    return null;
  end if;

  if v_payload ? 'view_id' then
    update public.link_views w
       set duration_ms = least(
             greatest(w.duration_ms, v_dur),
             floor(extract(epoch from (now() - w.ts)) * 1000)::integer + 30000,
             21600000),
           sections = (select coalesce((array_agg(distinct s order by s))[1:20], '{}')
                         from unnest(w.sections || v_secs) s),
           device = coalesce(w.device, v_dev),
           updated_at = now()
     where w.id = (v_payload ->> 'view_id')::uuid
       and w.token = p_token
       and w.ts > now() - interval '12 hours'
       and w.updated_at < now() - interval '5 seconds'
    returning w.id into v_id;
    return v_id;
  end if;

  -- serialise new views per token, then per broker, so the rate limits hold under concurrency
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
  perform pg_advisory_xact_lock(hashtextextended('maply.record_view.owner:' || v_owner::text, 0));
  select count(*) into v_recent from public.link_views
   where owner = v_owner and ts > now() - interval '1 day';
  if v_recent >= 3000 then
    return null;
  end if;

  insert into public.link_views (token, owner, sections, duration_ms, device)
  values (p_token, v_owner, v_secs, v_dur, v_dev)
  returning id into v_id;
  return v_id;
end;
$$;

comment on function public.record_view(text, jsonb) is 'Start (no view_id) or update (view_id, at most every 5 s) a view of a share link. Returns view id, or null (unknown link, throttled, rate limit).';
