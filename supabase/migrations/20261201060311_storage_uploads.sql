-- maply day-1 schema, part 6: private storage bucket "uploads".
-- Layout PDFs/images, logos and generated files, always under "<auth uid>/...".
-- 25 MB per object; pdf/png/jpeg/webp only (enforced by Storage on upload).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uploads', 'uploads', false, 26214400, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- A broker's logo must render on the public share page for anonymous visitors. An object is a
-- "brand asset" when some branding.logo_path points at it. Paths contain the owner's uid and a
-- file name, so they are not guessable; only the exact path is readable, never a listing.
create or replace function private.is_brand_asset(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.branding where logo_path = p_name);
$$;
revoke all on function private.is_brand_asset(text) from public;
grant execute on function private.is_brand_asset(text) to anon, authenticated;

create policy "uploads: owner or brand asset reads" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'uploads'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or private.is_brand_asset(name)
    )
  );

create policy "uploads: owner inserts" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "uploads: owner updates" on storage.objects
  for update to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "uploads: owner deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid()::text));
