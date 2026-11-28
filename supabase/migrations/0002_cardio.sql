-- Tanren — cardio sessions (v2). Run after 0001_init.sql.

create table if not exists public.cardio_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  kind text not null,
  minutes numeric not null,
  distance_km numeric,
  avg_hr int,
  kcal numeric not null default 0,
  notes text,
  started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists cardio_logs_user_date on public.cardio_logs (user_id, date);
create index if not exists cardio_logs_user_updated on public.cardio_logs (user_id, updated_at);

alter table public.cardio_logs enable row level security;
drop policy if exists "cardio_logs_owner_select" on public.cardio_logs;
drop policy if exists "cardio_logs_owner_insert" on public.cardio_logs;
drop policy if exists "cardio_logs_owner_update" on public.cardio_logs;
drop policy if exists "cardio_logs_owner_delete" on public.cardio_logs;
create policy "cardio_logs_owner_select" on public.cardio_logs for select using (auth.uid() = user_id);
create policy "cardio_logs_owner_insert" on public.cardio_logs for insert with check (auth.uid() = user_id);
create policy "cardio_logs_owner_update" on public.cardio_logs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "cardio_logs_owner_delete" on public.cardio_logs for delete using (auth.uid() = user_id);

drop trigger if exists cardio_logs_set_updated_at on public.cardio_logs;
create trigger cardio_logs_set_updated_at before insert or update on public.cardio_logs for each row execute function public.set_updated_at();

grant all on public.cardio_logs to authenticated;
