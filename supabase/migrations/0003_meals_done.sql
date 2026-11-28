-- Tanren — meals ticked as eaten per day (v3). Run after 0002_cardio.sql.
alter table public.daily_logs add column if not exists meals_done jsonb not null default '[]';
