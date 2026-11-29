"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, todayISO } from "@/lib/client";
import { buildRemaining } from "@/lib/lifeCounters";
import { useLifeSettings } from "@/lib/useLifeSettings";
import type { Aim, AimInput, Anchor, AnchorInput, Chapter, ChapterInput, Entry } from "@/lib/types";
import LifeCalendar from "@/components/LifeCalendar";
import RemainingPanel from "@/components/RemainingPanel";
import AnchorsPanel from "@/components/AnchorsPanel";
import LifeSettingsForm from "@/components/LifeSettingsForm";
import ChaptersPanel from "@/components/ChaptersPanel";
import AimsPanel from "@/components/AimsPanel";

const byStart = (a: Chapter, b: Chapter) =>
  a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : a.id - b.id;
const byDate = (a: Anchor, b: Anchor) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id);

// The Life tab: the existing life grid, now with the plan laid over it —
// anchors on the grid, what's left counted above it, and the editors below.
export default function LifePlan({ entries }: { entries: Entry[] }) {
  const { settings, save } = useLifeSettings();
  const [anchors, setAnchors] = useState<Anchor[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [aims, setAims] = useState<Aim[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api<Anchor[]>("/anchors"), api<Chapter[]>("/chapters"), api<Aim[]>("/aims")])
      .then(([a, c, m]) => {
        if (cancelled) return;
        setAnchors(a);
        setChapters(c);
        setAims(m);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const remaining = useMemo(() => buildRemaining(anchors, todayISO()), [anchors]);

  const onCreate = useCallback(async (input: AnchorInput) => {
    const { anchor } = await api<{ anchor: Anchor }>("/anchors", {
      method: "POST",
      body: JSON.stringify(input),
    });
    setAnchors((prev) => [...prev, anchor].sort(byDate));
  }, []);

  const onUpdate = useCallback(async (id: number, input: AnchorInput) => {
    const { anchor } = await api<{ anchor: Anchor }>(`/anchors/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    setAnchors((prev) => prev.map((a) => (a.id === id ? anchor : a)).sort(byDate));
  }, []);

  const onDelete = useCallback(async (id: number) => {
    await api(`/anchors/${id}`, { method: "DELETE" });
    setAnchors((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const onCreateChapter = useCallback(async (input: ChapterInput) => {
    const { chapter } = await api<{ chapter: Chapter }>("/chapters", {
      method: "POST",
      body: JSON.stringify(input),
    });
    setChapters((prev) => [...prev, chapter].sort(byStart));
  }, []);

  const onUpdateChapter = useCallback(async (id: number, input: ChapterInput) => {
    const { chapter } = await api<{ chapter: Chapter }>(`/chapters/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    setChapters((prev) => prev.map((c) => (c.id === id ? chapter : c)).sort(byStart));
  }, []);

  const onDeleteChapter = useCallback(async (id: number) => {
    await api(`/chapters/${id}`, { method: "DELETE" });
    setChapters((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const onCreateAim = useCallback(async (input: AimInput) => {
    const { aim } = await api<{ aim: Aim }>("/aims", {
      method: "POST",
      body: JSON.stringify(input),
    });
    setAims((prev) => [...prev, aim]);
  }, []);

  if (!settings) return null;

  return (
    <>
      <RemainingPanel model={remaining} />
      {loadError && <p className="marker-error">Couldn&rsquo;t load the life plan.</p>}
      <LifeCalendar
        entries={entries}
        dob={settings.dob}
        lifeYears={settings.life_years}
        anchors={anchors}
        chapters={chapters}
      />
      <AimsPanel aims={aims} chapters={chapters} onCreate={onCreateAim} />
      <ChaptersPanel
        chapters={chapters}
        onCreate={onCreateChapter}
        onUpdate={onUpdateChapter}
        onDelete={onDeleteChapter}
      />
      <AnchorsPanel
        anchors={anchors}
        onCreate={onCreate}
        onUpdate={onUpdate}
        onDelete={onDelete}
      />
      <LifeSettingsForm settings={settings} onSave={save} />
    </>
  );
}
