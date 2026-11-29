export type Entry = {
  id?: number;
  day: string;
  text: string;
  rock_id?: number | null;
  created_at?: string;
  updated_at?: string;
};

export type Streak = {
  current: number;
  best: number;
  loggedToday: boolean;
  lastDay: string | null;
};

export type Quote = {
  id: number;
  text: string;
  author: string;
  score: number;
  last_seen_at: string | null;
  created_at?: string;
  updated_at?: string;
  is_core?: boolean;
};


export type LifeMarker = {
  week_index: number;
  label: string;
  accent: string;
  created_at?: string;
  updated_at?: string;
};

// ---- Life Plan ----

export const ANCHOR_KINDS = [
  "birthday",
  "child_birth",
  "child_milestone",
  "fire",
  "pension",
  "other",
] as const;

export type AnchorKind = (typeof ANCHOR_KINDS)[number];

// Row of verum_anchors. `date` is a Postgres date, serialised YYYY-MM-DD.
export type Anchor = {
  id: number;
  title: string;
  date: string;
  kind: AnchorKind;
  person: string | null;
  created_at?: string;
  updated_at?: string;
};

export type AnchorInput = Pick<Anchor, "title" | "date" | "kind" | "person">;

// Row of verum_life_settings (singleton). Nulls mean "not set in the UI".
export type LifeSettingsRow = {
  dob: string | null;
  life_years: number | null;
  updated_at?: string;
};

// What the client works with: stored values resolved against env fallbacks.
export type LifeSettings = {
  dob: string;
  life_years: number;
  stored: LifeSettingsRow;
};

// Row of verum_chapters. end_date null = ongoing.
export type Chapter = {
  id: number;
  title: string;
  start_date: string;
  end_date: string | null;
  theme: string | null;
  created_at?: string;
  updated_at?: string;
};

export type ChapterInput = Pick<Chapter, "title" | "start_date" | "end_date" | "theme">;

export const ROCK_CATEGORIES = ["adventure", "family", "health", "work", "other"] as const;
export type RockCategory = (typeof ROCK_CATEGORIES)[number];

export const ROCK_TIERS = ["misogi", "monthly", "other"] as const;
export type RockTier = (typeof ROCK_TIERS)[number];

export const ROCK_STATUSES = ["planned", "done", "dropped"] as const;
export type RockStatus = (typeof ROCK_STATUSES)[number];

// Row of verum_rocks. forecast_p arrives as a string from PostgREST numeric;
// the API normalises it to a number.
export type Rock = {
  id: number;
  title: string;
  start_date: string;
  end_date: string;
  category: RockCategory;
  tier: RockTier;
  forecast_p: number | null;
  status: RockStatus;
  aim_id: number | null;
  intent: string | null;
  reflection: string | null;
  resolved_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type RockInput = Pick<
  Rock,
  "title" | "start_date" | "end_date" | "category" | "tier" | "status"
> & { aim_id?: number | null; forecast_p?: number | null };

export const AIM_STATUSES = ["open", "done", "dropped"] as const;
export type AimStatus = (typeof AIM_STATUSES)[number];

// Row of verum_aims.
export type Aim = {
  id: number;
  chapter_id: number | null;
  title: string;
  category: RockCategory;
  target_year: number | null;
  forecast_p: number | null;
  status: AimStatus;
  resolved_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type AimInput = Pick<Aim, "title" | "chapter_id" | "category" | "target_year" | "status"> & {
  forecast_p?: number | null;
};
