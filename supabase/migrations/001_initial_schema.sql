-- KP 2027 — Initial PostgreSQL Schema & Row-Level Security (Supabase)
-- Timezone standard: Asia/Kolkata

create extension if not exists "pgcrypto";

-- 1. User Profiles & Preferences
create table if not exists public.kp_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'KP User',
  timezone text not null default 'Asia/Kolkata',
  theme text not null default 'light' check (theme in ('light', 'dark')),
  week_start smallint not null default 1 check (week_start in (0, 1)),
  time_format text not null default '12h' check (time_format in ('12h', '24h')),
  default_cal_view text not null default 'month' check (default_cal_view in ('year', 'month', 'week', 'day', 'agenda')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Calendar Events (2027 & recurring)
create table if not exists public.kp_events (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'Personal',
  event_date date not null,
  start_time text,
  end_time text,
  recurrence jsonb,
  original_description text,
  import_batch_id text,
  reminder_minutes integer,
  created_at timestamptz not null default now()
);

-- 3. Academic Calendar Import Batches
create table if not exists public.kp_import_batches (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  source_filename text,
  imported_count integer not null default 0,
  skipped_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. College Timetable (Weekly Recurring + Overrides + One-time)
create table if not exists public.kp_timetable (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  start_time text not null,
  end_time text not null,
  subject text not null,
  faculty text,
  room text,
  instructions text,
  class_tasks text,
  is_one_time boolean not null default false,
  specific_date date,
  created_at timestamptz not null default now()
);

-- 5. Tomorrow's Preparation
create table if not exists public.kp_tomorrow_prep (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  prep_date date not null,
  subject text,
  prep_type text not null default 'General',
  title text not null,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- 6. Assignments & Deadlines
create table if not exists public.kp_assignments (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  subject text,
  description text,
  assigned_date date,
  due_date date,
  priority smallint not null default 2 check (priority between 1 and 4),
  estimated_minutes integer not null default 0,
  progress smallint not null default 0 check (progress between 0 and 100),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'submitted', 'graded', 'rescheduled')),
  subtasks jsonb not null default '[]'::jsonb,
  attachments jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default now()
);

-- 7. Technical Learning (AI/ML, Python, Language, DSA)
create table if not exists public.kp_learning_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  track text not null check (track in ('ai', 'py', 'lang')),
  log_date date not null,
  minutes integer not null default 0,
  status text not null default '' check (status in ('', 'done', 'partial', 'skipped', 'rescheduled')),
  notes text,
  details jsonb not null default '{}'::jsonb
);

create table if not exists public.kp_learning_topics (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  track text not null check (track in ('ai', 'py', 'lang')),
  title text not null,
  subtopic text,
  level text not null default 'Topic',
  resource_url text,
  completed boolean not null default false,
  status text not null default 'pending',
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.kp_dsa_problems (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  title text not null,
  platform text,
  topic text,
  difficulty text not null default 'Medium' check (difficulty in ('Easy', 'Medium', 'Hard')),
  status text not null default 'solved' check (status in ('attempted', 'solved', 'skipped', 'rescheduled')),
  revision_date date,
  minutes integer not null default 0,
  notes text
);

-- 8. Gym & Fitness
create table if not exists public.kp_gym_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  workout_type text,
  attended boolean not null default false,
  is_rest_day boolean not null default false,
  exercises jsonb not null default '[]'::jsonb,
  cardio_minutes integer not null default 0,
  duration_minutes integer not null default 0,
  steps integer not null default 0,
  notes text
);

create table if not exists public.kp_body_metrics (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  weight_kg numeric(5,2),
  chest_cm numeric(5,1),
  waist_cm numeric(5,1),
  arm_cm numeric(5,1),
  thigh_cm numeric(5,1)
);

-- 9. Face Skincare, Body Skincare, Bath & Hygiene
create table if not exists public.kp_care_routines (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  group_name text not null check (group_name in ('face', 'body', 'hyg')),
  name text not null,
  category text,
  slot text not null default 'Any' check (slot in ('AM', 'PM', 'Any')),
  frequency_days integer not null default 1,
  sort_order integer not null default 0
);

create table if not exists public.kp_care_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id text not null references public.kp_care_routines(id) on delete cascade,
  log_date date not null,
  completed boolean not null default true,
  skin_note text
);

-- 10. Goals & Daily Journal
create table if not exists public.kp_goals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'General',
  target_date date,
  milestones jsonb not null default '[]'::jsonb,
  progress smallint not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.kp_journal (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  learned text,
  accomplished text,
  went_wrong text,
  improve text,
  tomorrow_plan text,
  updated_at timestamptz not null default now()
);

-- 11. Unified Workspace State Snapshot (for atomic multi-device sync)
create table if not exists public.kp_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Indexes for fast user + date queries
create index if not exists idx_kp_events_user_date on public.kp_events(user_id, event_date);
create index if not exists idx_kp_assignments_user_due on public.kp_assignments(user_id, due_date);
create index if not exists idx_kp_learning_logs_user_date on public.kp_learning_logs(user_id, log_date);
create index if not exists idx_kp_dsa_user_date on public.kp_dsa_problems(user_id, log_date);
create index if not exists idx_kp_gym_user_date on public.kp_gym_logs(user_id, log_date);
create index if not exists idx_kp_journal_user_date on public.kp_journal(user_id, entry_date);

-- Enable Row-Level Security on ALL tables
alter table public.kp_profiles enable row level security;
alter table public.kp_events enable row level security;
alter table public.kp_import_batches enable row level security;
alter table public.kp_timetable enable row level security;
alter table public.kp_tomorrow_prep enable row level security;
alter table public.kp_assignments enable row level security;
alter table public.kp_learning_logs enable row level security;
alter table public.kp_learning_topics enable row level security;
alter table public.kp_dsa_problems enable row level security;
alter table public.kp_gym_logs enable row level security;
alter table public.kp_body_metrics enable row level security;
alter table public.kp_care_routines enable row level security;
alter table public.kp_care_logs enable row level security;
alter table public.kp_goals enable row level security;
alter table public.kp_journal enable row level security;
alter table public.kp_workspaces enable row level security;

-- RLS Policies: Each user can only access their own rows (idempotent)
drop policy if exists "kp_profiles_owner" on public.kp_profiles;
create policy "kp_profiles_owner" on public.kp_profiles for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "kp_events_owner" on public.kp_events;
create policy "kp_events_owner" on public.kp_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_import_batches_owner" on public.kp_import_batches;
create policy "kp_import_batches_owner" on public.kp_import_batches for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_timetable_owner" on public.kp_timetable;
create policy "kp_timetable_owner" on public.kp_timetable for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_tomorrow_prep_owner" on public.kp_tomorrow_prep;
create policy "kp_tomorrow_prep_owner" on public.kp_tomorrow_prep for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_assignments_owner" on public.kp_assignments;
create policy "kp_assignments_owner" on public.kp_assignments for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_learning_logs_owner" on public.kp_learning_logs;
create policy "kp_learning_logs_owner" on public.kp_learning_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_learning_topics_owner" on public.kp_learning_topics;
create policy "kp_learning_topics_owner" on public.kp_learning_topics for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_dsa_problems_owner" on public.kp_dsa_problems;
create policy "kp_dsa_problems_owner" on public.kp_dsa_problems for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_gym_logs_owner" on public.kp_gym_logs;
create policy "kp_gym_logs_owner" on public.kp_gym_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_body_metrics_owner" on public.kp_body_metrics;
create policy "kp_body_metrics_owner" on public.kp_body_metrics for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_care_routines_owner" on public.kp_care_routines;
create policy "kp_care_routines_owner" on public.kp_care_routines for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_care_logs_owner" on public.kp_care_logs;
create policy "kp_care_logs_owner" on public.kp_care_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_goals_owner" on public.kp_goals;
create policy "kp_goals_owner" on public.kp_goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_journal_owner" on public.kp_journal;
create policy "kp_journal_owner" on public.kp_journal for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kp_workspaces_owner" on public.kp_workspaces;
create policy "kp_workspaces_owner" on public.kp_workspaces for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
