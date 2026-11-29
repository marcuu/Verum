-- Life Plan, phase 1: anchors (fixed points in a life — births, FIRE,
-- pension…) and the life settings the grid and counters are computed from.
--
-- Same posture as every other verum_* table: Verum is a single-owner app
-- gated by a shared access token (no Supabase Auth, so no auth.uid() and no
-- user_id). RLS is enabled with NO policies, which denies the anon and
-- authenticated keys outright; the Next.js API routes reach these tables
-- with the service-role key only.

-- Singleton, like verum_notification_preferences. Nullable on purpose: an
-- unset value falls back to NEXT_PUBLIC_DOB / NEXT_PUBLIC_LIFE_YEARS so the
-- existing Life view is unchanged until the owner saves settings in the UI.
create table if not exists public.verum_life_settings (
  id boolean primary key default true,
  dob date,
  life_years int check (life_years between 1 and 130),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint singleton_life_settings check (id = true)
);

insert into public.verum_life_settings (id)
values (true)
on conflict (id) do nothing;

create table if not exists public.verum_anchors (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 80),
  date date not null,
  kind text not null check (
    kind in ('birthday', 'child_birth', 'child_milestone', 'fire', 'pension', 'other')
  ),
  person text check (person is null or char_length(person) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_verum_anchors_date on public.verum_anchors(date);

alter table public.verum_life_settings enable row level security;
alter table public.verum_anchors       enable row level security;
