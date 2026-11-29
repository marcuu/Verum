-- Life Plan, phase 4: aims (life goals) and the links that make the chain
--   journal entry → rock → aim → chapter.
--
-- • verum_aims: a goal, optionally inside a chapter (set null if the chapter
--   is deleted).
-- • verum_rocks.aim_id: the aim a rock serves (set null if the aim goes).
-- • verum_rocks.intent / reflection: answers to the auto-prompts — "what do
--   you want from this?" before, "what actually happened?" after.
-- • verum_entries.rock_id: the rock a journal day belongs to (set null if
--   the rock goes). Additive and nullable: existing entries are untouched.
--
-- Same posture as every other verum_* table: RLS on, no policies; the API
-- routes reach them with the service-role key only.

create table if not exists public.verum_aims (
  id bigint generated always as identity primary key,
  chapter_id bigint references public.verum_chapters(id) on delete set null,
  title text not null check (char_length(title) between 1 and 80),
  category text not null default 'other' check (
    category in ('adventure', 'family', 'health', 'work', 'other')
  ),
  target_year int check (target_year is null or target_year between 1900 and 2200),
  forecast_p numeric(4, 3) check (forecast_p is null or (forecast_p >= 0 and forecast_p <= 1)),
  status text not null default 'open' check (status in ('open', 'done', 'dropped')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_verum_aims_chapter on public.verum_aims(chapter_id);

alter table public.verum_aims enable row level security;

alter table public.verum_rocks
  add column if not exists aim_id bigint references public.verum_aims(id) on delete set null,
  add column if not exists intent text check (intent is null or char_length(intent) between 1 and 2000),
  add column if not exists reflection text check (reflection is null or char_length(reflection) between 1 and 4000);

create index if not exists idx_verum_rocks_aim on public.verum_rocks(aim_id);

alter table public.verum_entries
  add column if not exists rock_id bigint references public.verum_rocks(id) on delete set null;

create index if not exists idx_verum_entries_rock on public.verum_entries(rock_id);
