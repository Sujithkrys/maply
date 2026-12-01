-- maply day-1 schema, part 5: AI call log (cost/latency accounting).
-- Inserted only by server routes holding the secret key (service_role bypasses RLS);
-- signed-in users can read their own rows. On account deletion the rows are kept for cost
-- accounting but detached from the person (owner set null).

create table public.ai_calls (
  id            bigint generated always as identity primary key,
  owner         uuid references auth.users (id) on delete set null,
  feature       text not null check (feature ~ '^[a-z0-9:_-]{1,48}$'),
  model         text not null check (char_length(model) between 1 and 80),
  input_tokens  integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cost_usd      numeric(12, 6) not null default 0 check (cost_usd >= 0),
  latency_ms    integer check (latency_ms is null or latency_ms >= 0),
  ok            boolean not null,
  error         text check (error is null or char_length(error) <= 2000),
  created_at    timestamptz not null default now()
);
comment on table public.ai_calls is 'AI provider calls. Insert via server routes (service_role) only; owners read their own. Never store prompts or personal data in error.';

create index ai_calls_owner_created_idx on public.ai_calls (owner, created_at desc);

alter table public.ai_calls enable row level security;
create policy "ai_calls: owner reads" on public.ai_calls
  for select to authenticated using (owner = (select auth.uid()));

revoke all on table public.ai_calls from anon, authenticated;
grant select on table public.ai_calls to authenticated;
