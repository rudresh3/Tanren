-- Tanren — initial schema
-- Every table is owned by a user (user_id) and mirrors the on-device IndexedDB rows.
-- Ids are text (uuid or stable seed ids like "food_idli"); the primary key is (user_id, id)
-- so the same seed id can exist per user. Row Level Security restricts all access to the owner.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- helpers
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = coalesce(new.updated_at, now());
  return new;
end $$;

-- Macro: create a user-owned table with common columns + RLS
-- (written out per table for clarity / Supabase SQL editor compatibility)

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  age int not null,
  gender text not null,
  height_cm numeric not null,
  start_weight_kg numeric not null,
  target_weight_kg numeric not null,
  duration_days int not null default 100,
  start_date date not null,
  activity_level text not null,
  dietary_preference text not null,
  allergies jsonb not null default '[]',
  restrictions jsonb not null default '[]',
  equipment jsonb not null default '[]',
  experience text not null,
  workout_time text not null,
  step_target int not null default 8000,
  water_target_ml int not null default 3000,
  weekly_budget numeric not null default 0,
  currency text not null default 'INR',
  weight_unit text not null default 'kg',
  onboarding_complete boolean not null default false,
  demo_mode boolean default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- ---------------------------------------------------------------- fitness_goals
create table if not exists public.fitness_goals (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  mode text not null default 'auto',
  calorie_target int not null,
  protein_g numeric not null,
  carbs_g numeric not null,
  fat_g numeric not null,
  fibre_g numeric not null,
  deficit_kcal int not null default 0,
  protein_per_kg numeric not null default 1.8,
  fat_pct numeric not null default 0.25,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- ---------------------------------------------------------------- daily_logs
create table if not exists public.daily_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  water_ml int not null default 0,
  steps int not null default 0,
  sleep_hours numeric,
  mood int,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists daily_logs_user_date on public.daily_logs (user_id, date);

-- ---------------------------------------------------------------- weight_entries
create table if not exists public.weight_entries (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  weight_kg numeric not null,
  time text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists weight_entries_user_date on public.weight_entries (user_id, date);

-- ---------------------------------------------------------------- body_measurements
create table if not exists public.body_measurements (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  waist_cm numeric,
  chest_cm numeric,
  arms_cm numeric,
  thighs_cm numeric,
  hips_cm numeric,
  body_fat_pct numeric,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists body_measurements_user_date on public.body_measurements (user_id, date);

-- ---------------------------------------------------------------- foods
create table if not exists public.foods (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  name_local text,
  category text not null,
  meal_types jsonb not null default '[]',
  is_raw boolean not null default false,
  serving_label text not null,
  serving_grams numeric not null,
  per100 jsonb not null,                -- {kcal, protein, carbs, fat, fibre}
  cost_per_serving numeric not null default 0,
  ingredients jsonb,
  preparation text,
  source text not null default 'user',  -- verified | estimate | label | user
  source_ref text,
  tags jsonb,
  is_custom boolean not null default true,
  is_favourite boolean default false,
  grocery_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists foods_user_name on public.foods (user_id, name);

-- ---------------------------------------------------------------- recipes
create table if not exists public.recipes (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  description text,
  portions int not null default 1,
  prep_minutes int not null default 0,
  cook_minutes int not null default 0,
  instructions jsonb not null default '[]',
  meal_types jsonb not null default '[]',
  tags jsonb not null default '[]',
  storage text not null default '',
  fridge_days int not null default 3,
  freezer_months int,
  reheating text not null default '',
  is_meal_prep boolean not null default true,
  is_custom boolean not null default true,
  source text not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id),
  constraint recipes_fridge_days_safe check (fridge_days between 0 and 4)
);

-- ---------------------------------------------------------------- recipe_ingredients
create table if not exists public.recipe_ingredients (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  recipe_id text not null,
  food_id text not null,
  grams numeric not null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists recipe_ingredients_recipe on public.recipe_ingredients (user_id, recipe_id);

-- ---------------------------------------------------------------- meal_plans
create table if not exists public.meal_plans (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  kind text not null,              -- weekly | favourite_meal
  meal_type text,
  days jsonb not null default '[]',
  items jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- ---------------------------------------------------------------- meal_entries
create table if not exists public.meal_entries (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  meal_type text not null,
  food_id text,
  recipe_id text,
  name text not null,
  grams numeric not null,
  kcal numeric not null,
  protein numeric not null,
  carbs numeric not null,
  fat numeric not null,
  fibre numeric not null,
  cost numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists meal_entries_user_date on public.meal_entries (user_id, date);

-- ---------------------------------------------------------------- grocery_items
create table if not exists public.grocery_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  key text not null,
  unit text not null,
  quantity numeric not null default 0,
  remaining numeric not null default 0,
  cost_per_unit numeric not null default 0,
  low_stock_threshold numeric not null default 0,
  expiry_date date,
  linked_food_ids jsonb not null default '[]',
  on_shopping_list boolean not null default false,
  shopping_qty numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists grocery_items_user_key on public.grocery_items (user_id, key);

-- ---------------------------------------------------------------- grocery_purchases
create table if not exists public.grocery_purchases (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  item_id text not null,
  item_name text not null,
  quantity numeric not null,
  unit text not null,
  price numeric not null,
  store text,
  date date not null,
  expiry_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists grocery_purchases_user_date on public.grocery_purchases (user_id, date);

-- ---------------------------------------------------------------- workout_splits
create table if not exists public.workout_splits (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  days jsonb not null default '[]',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- ---------------------------------------------------------------- exercises
create table if not exists public.exercises (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  muscle_group text not null,
  secondary jsonb,
  equipment text not null,
  is_custom boolean not null default true,
  default_sets int,
  default_reps int,
  default_rest_sec int,
  notes text,
  is_bodyweight boolean,
  is_timed boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- ---------------------------------------------------------------- workout_sessions
create table if not exists public.workout_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  title text not null,
  muscle_groups jsonb not null default '[]',
  started_at timestamptz not null,
  ended_at timestamptz,
  completed boolean not null default false,
  notes text,
  exercise_order jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists workout_sessions_user_date on public.workout_sessions (user_id, date);

-- ---------------------------------------------------------------- workout_sets
create table if not exists public.workout_sets (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  session_id text not null,
  exercise_id text not null,
  set_index int not null,
  reps int not null,
  weight_kg numeric not null default 0,
  rest_sec int not null default 90,
  completed boolean not null default false,
  notes text,
  date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists workout_sets_session on public.workout_sets (user_id, session_id);
create index if not exists workout_sets_exercise_date on public.workout_sets (user_id, exercise_id, date);

-- ---------------------------------------------------------------- habits
create table if not exists public.habits (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  icon text not null,
  auto_key text,
  is_active boolean not null default true,
  "order" int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- ---------------------------------------------------------------- habit_logs
create table if not exists public.habit_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  habit_id text not null,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists habit_logs_user_date on public.habit_logs (user_id, date);

-- ---------------------------------------------------------------- supplements
create table if not exists public.supplements (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  brand text,
  serving_size text not null,
  daily_quantity numeric not null default 1,
  servings_per_pack numeric,
  cost numeric not null default 0,
  remaining_servings numeric not null default 0,
  purchase_date date,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- ---------------------------------------------------------------- supplement_logs
create table if not exists public.supplement_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  supplement_id text not null,
  taken boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists supplement_logs_user_date on public.supplement_logs (user_id, date);

-- ---------------------------------------------------------------- progress_photos
-- Metadata only. Image bytes stay on-device (IndexedDB). If you later want cloud photos,
-- use a private Storage bucket and store the object path in `storage_path`.
create table if not exists public.progress_photos (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  pose text not null,
  notes text,
  is_private boolean not null default true,
  weight_kg numeric,
  storage_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- ---------------------------------------------------------------- RLS + triggers (all tables)
do $$
declare t text;
begin
  for t in select unnest(array[
    'profiles','fitness_goals','daily_logs','weight_entries','body_measurements','foods','recipes',
    'recipe_ingredients','meal_plans','meal_entries','grocery_items','grocery_purchases','workout_splits',
    'exercises','workout_sessions','workout_sets','habits','habit_logs','supplements','supplement_logs','progress_photos'
  ]) loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s_owner_select" on public.%I', t, t);
    execute format('drop policy if exists "%s_owner_insert" on public.%I', t, t);
    execute format('drop policy if exists "%s_owner_update" on public.%I', t, t);
    execute format('drop policy if exists "%s_owner_delete" on public.%I', t, t);
    execute format('create policy "%s_owner_select" on public.%I for select using (auth.uid() = user_id)', t, t);
    execute format('create policy "%s_owner_insert" on public.%I for insert with check (auth.uid() = user_id)', t, t);
    execute format('create policy "%s_owner_update" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t);
    execute format('create policy "%s_owner_delete" on public.%I for delete using (auth.uid() = user_id)', t, t);
    execute format('create index if not exists %I on public.%I (user_id, updated_at)', t || '_user_updated', t);
    execute format('drop trigger if exists %I on public.%I', t || '_set_updated_at', t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
  end loop;
end $$;

-- Grants (Supabase default roles)
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to authenticated;
