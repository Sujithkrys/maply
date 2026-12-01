-- maply hardening, part 2: logos move to their own PUBLIC bucket 'brand'; 'uploads' becomes
-- strictly owner-only.
--
-- Before: logos lived in the private 'uploads' bucket under "<uid>/branding/..." and a SELECT
-- policy let anyone read any object some branding.logo_path pointed at. Storage listing goes
-- through the same SELECT policy, so signed-out visitors could list the bucket root (every
-- broker uid with a logo) and each logo file, and get_share returned the owner's uid inside
-- logo_path.
--
-- Now:
--   bucket 'brand': public (objects served at /storage/v1/object/public/brand/<name>), png/jpeg/
--   webp, 1 MB. Names are "<32 hex random>.<ext>" with no uid in them; the owner is recorded in
--   storage.objects.owner_id by Storage itself. Signed-in brokers may insert (max 10 objects
--   each), and see/delete only their own objects. Anonymous visitors have no SELECT policy, so
--   they cannot list anything; they can only fetch a public URL whose random name they know.
--   branding.logo_path holds that bare name and must point at one of the owner's own objects.
--   'uploads': SELECT is owner-only again; private.is_brand_asset is dropped.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brand', 'brand', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function private.brand_quota_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from storage.objects
           where bucket_id = 'brand' and owner_id = (select auth.uid())::text) < 10;
$$;
revoke all on function private.brand_quota_ok() from public, anon, authenticated, service_role;
grant execute on function private.brand_quota_ok() to authenticated;

create policy "brand: owner inserts" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'brand'
    and name ~ '^[0-9a-f]{32}\.(png|jpg|webp)$'
    and private.brand_quota_ok()
  );
-- owner-only: needed by Storage for delete (DELETE ... WHERE reads the row); never anon
create policy "brand: owner reads own" on storage.objects
  for select to authenticated
  using (bucket_id = 'brand' and owner_id = (select auth.uid()::text));
create policy "brand: owner deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'brand' and owner_id = (select auth.uid()::text));

-- uploads: strictly owner-only reads
drop policy "uploads: owner or brand asset reads" on storage.objects;
create policy "uploads: owner reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid()::text));
drop function private.is_brand_asset(text);

-- branding.logo_path: bare random name in 'brand' (old "<uid>/..." paths are dropped; the
-- broker uploads the logo again)
update public.branding set logo_path = null where logo_path is not null;
alter table public.branding drop constraint branding_check;
alter table public.branding add constraint branding_logo_path_check
  check (logo_path is null or logo_path ~ '^[0-9a-f]{32}\.(png|jpg|webp)$');
comment on column public.branding.logo_path is 'Object name in the public bucket brand ("<random>.<ext>", no uid). Must be one of the owner''s own objects.';

create or replace function private.check_brand_logo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.logo_path is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.logo_path is not distinct from old.logo_path then
    return new;
  end if;
  -- upsert (INSERT ... ON CONFLICT DO UPDATE) that keeps the stored logo
  if tg_op = 'INSERT' and exists (select 1 from public.branding where owner = new.owner and logo_path = new.logo_path) then
    return new;
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'brand' and name = new.logo_path and owner_id = new.owner::text
  ) then
    raise exception 'logo_path must be one of your own uploaded logos' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.check_brand_logo() from public, anon, authenticated, service_role;

create trigger branding_logo_check before insert or update on public.branding
  for each row execute function private.check_brand_logo();

comment on function public.get_share(text) is 'Public share page payload for a token, or null (unknown/revoked/expired). broker.branding.logo_path is a bare object name in the public bucket brand (no uid).';
