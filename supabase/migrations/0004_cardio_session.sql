-- Tanren — link cardio finishers to the strength session they followed (v4). Run after 0003_meals_done.sql.

alter table public.cardio_logs add column if not exists session_id text;
create index if not exists cardio_logs_user_session on public.cardio_logs (user_id, session_id);
