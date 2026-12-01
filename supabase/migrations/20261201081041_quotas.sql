-- maply hardening, part 1: per-account quotas, so one account cannot fill the free plan's
-- 500 MB database / 1 GB storage and push the project into read-only mode for every broker.
--
-- BEFORE INSERT triggers raise 54000 (program_limit_exceeded) over these caps:
--   scenes       300 per account (an upsert of an existing (owner, unit_id) always passes)
--   share_links  200 created per rolling 24 h, 2000 in total
--   outputs      5000 in total
-- Each check is serialised per owner with a transaction-scoped advisory lock, so concurrent
-- inserts cannot all pass the count together.
-- Storage: bucket 'uploads' drops to 10 MB per object (layout PDFs fit comfortably) and a
-- broker may keep at most 500 objects there (insert policy, through a SECURITY DEFINER count).
-- outputs.credits is no longer chosen by the client: the trigger copies the price of the
-- output's kind from credit_prices (the ledger stays the source of truth for spending).

create or replace function private.lock_owner_quota(p_owner uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('maply.quota:' || p_owner::text, 0));
$$;
revoke all on function private.lock_owner_quota(uuid) from public, anon, authenticated, service_role;

create or replace function private.enforce_scene_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_owner_quota(new.owner);
  if exists (select 1 from public.scenes where owner = new.owner and unit_id = new.unit_id) then
    return new; -- INSERT ... ON CONFLICT DO UPDATE of a scene the broker already has
  end if;
  if (select count(*) from public.scenes where owner = new.owner) >= 300 then
    raise exception 'scene limit reached (300 per account)' using errcode = '54000';
  end if;
  return new;
end;
$$;

create or replace function private.enforce_share_link_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_owner_quota(new.owner);
  if (select count(*) from public.share_links where owner = new.owner and created_at > now() - interval '24 hours') >= 200 then
    raise exception 'share link limit reached (200 per day)' using errcode = '54000';
  end if;
  if (select count(*) from public.share_links where owner = new.owner) >= 2000 then
    raise exception 'share link limit reached (2000 per account)' using errcode = '54000';
  end if;
  return new;
end;
$$;

create or replace function private.enforce_output_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_owner_quota(new.owner);
  if (select count(*) from public.outputs where owner = new.owner) >= 5000 then
    raise exception 'output limit reached (5000 per account)' using errcode = '54000';
  end if;
  -- display value only, derived server-side (never client-chosen)
  new.credits := coalesce((select credits from public.credit_prices where service = new.kind), 0);
  return new;
end;
$$;

revoke all on function private.enforce_scene_quota() from public, anon, authenticated, service_role;
revoke all on function private.enforce_share_link_quota() from public, anon, authenticated, service_role;
revoke all on function private.enforce_output_quota() from public, anon, authenticated, service_role;

create trigger scenes_quota before insert on public.scenes
  for each row execute function private.enforce_scene_quota();
create trigger share_links_quota before insert on public.share_links
  for each row execute function private.enforce_share_link_quota();
create trigger outputs_quota before insert on public.outputs
  for each row execute function private.enforce_output_quota();

-- outputs.credits: no longer client-writable
revoke insert on table public.outputs from authenticated;
grant insert (owner, kind, unit_id, meta, storage_path) on table public.outputs to authenticated;
comment on column public.outputs.credits is 'Price of this kind at creation (credit_prices), set by trigger. Display only; the ledger is the source of truth.';

-- storage: smaller objects, and a per-broker object cap in 'uploads'
update storage.buckets set file_size_limit = 10485760 where id = 'uploads';

create or replace function private.uploads_quota_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from storage.objects
           where bucket_id = 'uploads' and owner_id = (select auth.uid())::text) < 500;
$$;
revoke all on function private.uploads_quota_ok() from public, anon, authenticated, service_role;
grant execute on function private.uploads_quota_ok() to authenticated;

drop policy "uploads: owner inserts" on storage.objects;
create policy "uploads: owner inserts" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'uploads'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and private.uploads_quota_ok()
  );
