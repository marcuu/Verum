-- Life Plan, phase 2: chapters — the eras of a life, drawn as shaded bands
-- across the Life grid. end_date null means "ongoing" (runs to the horizon).
--
-- Same posture as every other verum_* table: RLS on, no policies; the API
-- routes reach it with the service-role key only.

create table if not exists public.verum_chapters (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 60),
  start_date date not null,
  end_date date,
  theme text check (theme is null or char_length(theme) between 1 and 280),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint verum_chapters_range check (end_date is null or end_date >= start_date)
);

create index if not exists idx_verum_chapters_start on public.verum_chapters(start_date);

alter table public.verum_chapters enable row level security;
