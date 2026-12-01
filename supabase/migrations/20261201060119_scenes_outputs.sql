-- maply day-1 schema, part 3: 3D studio scenes and generated outputs (owner-only via RLS).

-- One SceneDoc (apps/web/lib/scene/types.ts) per owner + unit. Upsert on (owner, unit_id).
create table public.scenes (
  owner      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  unit_id    text not null check (unit_id ~ '^[A-Za-z0-9:._-]{1,120}$'),
  doc        jsonb not null check (jsonb_typeof(doc) = 'object' and octet_length(doc::text) <= 262144),
  updated_at timestamptz not null default now(),
  primary key (owner, unit_id)
);
comment on table public.scenes is '3D studio SceneDoc per broker and unit (max 256 KB JSON).';

create trigger scenes_touch before insert or update on public.scenes
  for each row execute function private.touch_updated_at();

alter table public.scenes enable row level security;
create policy "scenes: owner reads" on public.scenes
  for select to authenticated using (owner = (select auth.uid()));
create policy "scenes: owner inserts" on public.scenes
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "scenes: owner updates" on public.scenes
  for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "scenes: owner deletes" on public.scenes
  for delete to authenticated using (owner = (select auth.uid()));

revoke all on table public.scenes from anon, authenticated;
grant select, delete on table public.scenes to authenticated;
grant insert (owner, unit_id, doc) on table public.scenes to authenticated;
-- owner/unit_id are included so supabase-js upsert() (ON CONFLICT DO UPDATE SET <payload cols>) works;
-- the policy's WITH CHECK keeps owner pinned to the caller.
grant update (owner, unit_id, doc) on table public.scenes to authenticated;

-- Generated outputs (layout sheet, one-pager, 3D stills ...). storage_path points into bucket
-- uploads under <owner>/. kind = service id (apps/web/lib/services.ts).
create table public.outputs (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind         text not null check (kind ~ '^[a-z0-9-]{1,32}$'),
  unit_id      text not null check (unit_id ~ '^[A-Za-z0-9:._-]{1,120}$'),
  credits      integer not null default 0 check (credits between 0 and 10000),
  meta         jsonb not null default '{}'::jsonb check (jsonb_typeof(meta) = 'object' and octet_length(meta::text) <= 16384),
  storage_path text check (
                 storage_path is null
                 or (char_length(storage_path) <= 300 and split_part(storage_path, '/', 1) = owner::text and storage_path !~ '\.\.')
               ),
  created_at   timestamptz not null default now()
);
comment on table public.outputs is 'Outputs a broker generated. credits = what the run cost (display only; the ledger is the source of truth).';

create index outputs_owner_created_idx on public.outputs (owner, created_at desc);

alter table public.outputs enable row level security;
create policy "outputs: owner reads" on public.outputs
  for select to authenticated using (owner = (select auth.uid()));
create policy "outputs: owner inserts" on public.outputs
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "outputs: owner deletes" on public.outputs
  for delete to authenticated using (owner = (select auth.uid()));

revoke all on table public.outputs from anon, authenticated;
grant select, delete on table public.outputs to authenticated;
grant insert (owner, kind, unit_id, credits, meta, storage_path) on table public.outputs to authenticated;
