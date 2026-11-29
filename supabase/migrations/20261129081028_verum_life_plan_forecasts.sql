-- Life Plan, phase 5: forecasts + annual review.
--
-- forecast_p already exists on rocks and aims. What calibration needs in
-- addition is *when* a forecast resolved, so it can be scored by year:
-- resolved_at is set by the API when status moves to done/dropped and
-- cleared if it moves back. The outcome itself is the status (done = 1,
-- dropped = 0).
--
-- Backfill: rows already resolved take their updated_at as the best
-- available resolution time.

alter table public.verum_rocks add column if not exists resolved_at timestamptz;
alter table public.verum_aims  add column if not exists resolved_at timestamptz;

update public.verum_rocks set resolved_at = updated_at
where resolved_at is null and status in ('done', 'dropped');

update public.verum_aims set resolved_at = updated_at
where resolved_at is null and status in ('done', 'dropped');
