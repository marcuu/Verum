// Chapters: the eras of a life. Validation and the date → chapter lookup the
// Life grid uses to shade its bands. Pure; shared by routes and components.

import { isValidDayString } from "@/lib/dates";
import { addDaysUTC, parseISODateUTC, toISODateUTC } from "@/lib/lifeWeeks";
import { ACCENTS } from "@/lib/lifePlan";
import type { Chapter, ChapterInput } from "@/lib/types";

export const MAX_CHAPTER_TITLE = 60;
export const MAX_CHAPTER_THEME = 280;

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const inRange = (d: string) => d >= "1900-01-01" && d <= "2200-12-31";

// Full chapter (create) or, with `partial`, only the fields given (update).
// A partial update can't check start ≤ end on its own; the DB constraint
// backs that up, and the route merges with the stored row before checking.
export function parseChapterInput(
  body: unknown,
  { partial = false }: { partial?: boolean } = {}
): Result<Partial<ChapterInput>> {
  if (!body || typeof body !== "object") return { ok: false, error: "body required" };
  const b = body as Record<string, unknown>;
  const out: Partial<ChapterInput> = {};

  if (!partial || "title" in b) {
    const title = typeof b.title === "string" ? b.title.trim() : "";
    if (!title) return { ok: false, error: "title required" };
    if (title.length > MAX_CHAPTER_TITLE)
      return { ok: false, error: `title must be ≤ ${MAX_CHAPTER_TITLE} characters` };
    out.title = title;
  }
  if (!partial || "start_date" in b) {
    if (!isValidDayString(b.start_date) || !inRange(b.start_date))
      return { ok: false, error: "start_date must be a valid YYYY-MM-DD" };
    out.start_date = b.start_date;
  }
  if (!partial || "end_date" in b) {
    if (b.end_date == null || b.end_date === "") out.end_date = null;
    else if (!isValidDayString(b.end_date) || !inRange(b.end_date))
      return { ok: false, error: "end_date must be a valid YYYY-MM-DD or empty" };
    else out.end_date = b.end_date;
  }
  if (!partial || "theme" in b) {
    if (b.theme != null && typeof b.theme !== "string")
      return { ok: false, error: "theme must be text" };
    const theme = typeof b.theme === "string" ? b.theme.trim() : "";
    if (theme.length > MAX_CHAPTER_THEME)
      return { ok: false, error: `theme must be ≤ ${MAX_CHAPTER_THEME} characters` };
    out.theme = theme || null;
  }
  if (out.start_date && out.end_date && out.end_date < out.start_date)
    return { ok: false, error: "end_date must be on or after start_date" };
  if (partial && Object.keys(out).length === 0)
    return { ok: false, error: "nothing to update" };
  return { ok: true, value: out };
}

export function chapterContains(c: Pick<Chapter, "start_date" | "end_date">, day: string): boolean {
  return c.start_date <= day && (c.end_date === null || day <= c.end_date);
}

// The chapter a day belongs to. Overlaps are allowed (a new era can begin
// before the last formally ends); the most recently started one wins.
export function chapterAt<T extends Pick<Chapter, "start_date" | "end_date">>(
  chapters: T[],
  day: string
): T | null {
  let best: T | null = null;
  for (const c of chapters) {
    if (chapterContains(c, day) && (!best || c.start_date > best.start_date)) best = c;
  }
  return best;
}

// A week belongs to the chapter containing its Thursday (the ISO-week rule:
// the week sits where most of its days do).
export function chapterForWeek<T extends Pick<Chapter, "start_date" | "end_date">>(
  chapters: T[],
  mondayISO: string
): T | null {
  return chapterAt(chapters, toISODateUTC(addDaysUTC(parseISODateUTC(mondayISO), 3)));
}

const BAND_ACCENTS = [ACCENTS.blue, ACCENTS.sage, ACCENTS.amber, ACCENTS.rose];

// Band colour per chapter, cycling the palette in start order so adjacent
// chapters never share a colour (with ≥ 2 accents).
export function chapterAccents(chapters: Chapter[]): Map<number, string> {
  const sorted = [...chapters].sort((a, b) =>
    a.start_date === b.start_date ? a.id - b.id : a.start_date < b.start_date ? -1 : 1
  );
  return new Map(sorted.map((c, i) => [c.id, BAND_ACCENTS[i % BAND_ACCENTS.length]]));
}
