// View models for the Life tab's three layouts (Almanac, Ledger, Map).
// Pure: turn the plan's raw rows into what each layout shows.

import { chapterAt } from "@/lib/chapters";
import type { RemainingModel } from "@/lib/lifeCounters";
import type { Aim, Anchor, Chapter } from "@/lib/types";

export const LIFE_LAYOUTS = ["almanac", "ledger", "map"] as const;
export type LifeLayout = (typeof LIFE_LAYOUTS)[number];
export const DEFAULT_LAYOUT: LifeLayout = "almanac";

export function isLifeLayout(v: unknown): v is LifeLayout {
  return typeof v === "string" && (LIFE_LAYOUTS as readonly string[]).includes(v);
}

export const LAYOUT_META: Record<LifeLayout, { label: string; hint: string }> = {
  almanac: { label: "Almanac", hint: "What's left, then your life as chapters" },
  ledger: { label: "Ledger", hint: "Compact lists, one at a time" },
  map: { label: "Map", hint: "Plan directly on the grid" },
};

export type Highlight = {
  key: string;
  value: string;
  label: string;
  sub?: string;
};

const n = (v: number) => v.toLocaleString("en-GB");

// The counters worth a glance, most poignant first: summers with everyone,
// summers with each child, weekends to FIRE and pension, then Christmases
// before each other upcoming anchor. Past anchors are left out.
export function remainingHighlights(m: RemainingModel): Highlight[] {
  const out: Highlight[] = [];
  if (m.allChildren) {
    out.push({
      key: "all",
      value: n(m.allChildren.summers),
      label: "summers with everyone at home",
      sub: m.allChildren.lastSummer !== null ? `last ${m.allChildren.lastSummer}` : undefined,
    });
  }
  for (const c of m.children) {
    out.push({
      key: `child-${c.anchorId}`,
      value: n(c.summers),
      label: `summers with ${c.name}`,
      sub: c.unborn ? "not yet born" : c.lastSummer !== null ? `last ${c.lastSummer}` : undefined,
    });
  }
  for (const c of [...m.fire, ...m.pension]) {
    if (c.past) continue;
    out.push({
      key: `until-${c.anchorId}`,
      value: n(c.weekends),
      label: `weekends until ${c.title}`,
      sub: `${n(c.weeks)} weeks`,
    });
  }
  const counted = new Set(out.map((h) => h.key));
  for (const c of m.countdowns) {
    if (c.past || c.kind === "fire" || c.kind === "pension" || counted.has(`until-${c.anchorId}`)) continue;
    out.push({
      key: `xmas-${c.anchorId}`,
      value: n(c.christmases),
      label: `${c.christmases === 1 ? "Christmas" : "Christmases"} before ${c.title}`,
      sub: c.date,
    });
  }
  return out;
}

export type StoryItem =
  | { kind: "anchor"; id: number; date: string; anchor: Anchor }
  | { kind: "aim"; id: number; date: string; aim: Aim };

export type StoryGroup = { chapter: Chapter | null; items: StoryItem[] };

// An aim's place in time: mid-year of its target year, else undated (end).
const aimDate = (a: Aim) => (a.target_year !== null ? `${a.target_year}-07-01` : "9999-12-31");

// The life as a story: chapters in order, each holding the anchors that fall
// in it and the aims filed under it (or, failing that, whose target year it
// covers). Whatever fits no chapter is grouped at the end.
export function storyGroups(chapters: Chapter[], anchors: Anchor[], aims: Aim[]): StoryGroup[] {
  const sorted = [...chapters].sort((a, b) =>
    a.start_date === b.start_date ? a.id - b.id : a.start_date < b.start_date ? -1 : 1
  );
  const groups = new Map<number | null, StoryItem[]>(sorted.map((c) => [c.id, []]));
  groups.set(null, []);
  const ids = new Set(sorted.map((c) => c.id));

  for (const anchor of anchors) {
    const c = chapterAt(sorted, anchor.date);
    groups.get(c?.id ?? null)!.push({ kind: "anchor", id: anchor.id, date: anchor.date, anchor });
  }
  for (const aim of aims) {
    const date = aimDate(aim);
    const home =
      aim.chapter_id !== null && ids.has(aim.chapter_id)
        ? aim.chapter_id
        : aim.target_year !== null
          ? chapterAt(sorted, date)?.id ?? null
          : null;
    groups.get(home)!.push({ kind: "aim", id: aim.id, date, aim });
  }

  const byDate = (a: StoryItem, b: StoryItem) =>
    a.date === b.date ? (a.kind === b.kind ? a.id - b.id : a.kind === "anchor" ? -1 : 1) : a.date < b.date ? -1 : 1;
  const out: StoryGroup[] = sorted.map((chapter) => ({
    chapter,
    items: groups.get(chapter.id)!.sort(byDate),
  }));
  const loose = groups.get(null)!.sort(byDate);
  if (loose.length) out.push({ chapter: null, items: loose });
  return out;
}
