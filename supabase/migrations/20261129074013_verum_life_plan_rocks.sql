-- Life Plan, phase 3: rocks — the planned events booked first ("big rocks"),
-- rendered as spans on the Year view.
--
-- aim_id is deliberately absent: aims don't exist yet. The phase that adds
-- verum_aims adds rocks.aim_id (nullable FK, on delete set null) with it.
-- forecast_p is here now so phase 5 needs no backfill; nothing writes it yet.
--
-- Same posture as every other verum_* table: RLS on, no policies; the API
-- routes reach it with the service-role key only.

create table if not exists public.verum_rocks (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 80),
  start_date date not null,
  end_date date not null,
  category text not null default 'other' check (
    category in ('adventure', 'family', 'health', 'work', 'other')
  ),
  tier text not null default 'other' check (tier in ('misogi', 'monthly', 'other')),
  forecast_p numeric(4, 3) check (forecast_p is null or (forecast_p >= 0 and forecast_p <= 1)),
  status text not null default 'planned' check (status in ('planned', 'done', 'dropped')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint verum_rocks_range check (end_date >= start_date)
);

create index if not exists idx_verum_rocks_range on public.verum_rocks(start_date, end_date);

alter table public.verum_rocks enable row level security;
