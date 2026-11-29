"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, todayISO } from "@/lib/client";
import { buildRemaining } from "@/lib/lifeCounters";
import { useLifeSettings } from "@/lib/useLifeSettings";
import type { Anchor, AnchorInput, Entry } from "@/lib/types";
import LifeCalendar from "@/components/LifeCalendar";
import RemainingPanel from "@/components/RemainingPanel";
import AnchorsPanel from "@/components/AnchorsPanel";
import LifeSettingsForm from "@/components/LifeSettingsForm";

const byDate = (a: Anchor, b: Anchor) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id);

// The Life tab: the existing life grid, now with the plan laid over it —
// anchors on the grid, what's left counted above it, and the editors below.
export default function LifePlan({ entries }: { entries: Entry[] }) {
  const { settings, save } = useLifeSettings();
  const [anchors, setAnchors] = useState<Anchor[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<Anchor[]>("/anchors")
      .then((data) => {
        if (!cancelled) setAnchors(data);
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

  if (!settings) return null;

  return (
    <>
      <RemainingPanel model={remaining} />
      {loadError && <p className="marker-error">Couldn&rsquo;t load anchors.</p>}
      <LifeCalendar
        entries={entries}
        dob={settings.dob}
        lifeYears={settings.life_years}
        anchors={anchors}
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
