"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Aim, AimInput, Anchor, AnchorInput, Chapter, ChapterInput } from "@/lib/types";

const byStart = (a: Chapter, b: Chapter) =>
  a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : a.id - b.id;
const byDate = (a: Anchor, b: Anchor) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id);

// Anchors, chapters and aims for the Life tab, with create/update/delete.
// Each mutation returns once the server has it, so callers can close sheets.
export function usePlan() {
  const [anchors, setAnchors] = useState<Anchor[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [aims, setAims] = useState<Aim[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api<Anchor[]>("/anchors"), api<Chapter[]>("/chapters"), api<Aim[]>("/aims")])
      .then(([a, c, m]) => {
        if (cancelled) return;
        setAnchors([...a].sort(byDate));
        setChapters([...c].sort(byStart));
        setAims(m);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const send = <T,>(path: string, method: string, body?: unknown) =>
    api<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

  const saveAnchor = useCallback(async (id: number | null, input: AnchorInput) => {
    const { anchor } = await send<{ anchor: Anchor }>(id ? `/anchors/${id}` : "/anchors", id ? "PATCH" : "POST", input);
    setAnchors((prev) => (id ? prev.map((a) => (a.id === id ? anchor : a)) : [...prev, anchor]).sort(byDate));
  }, []);
  const deleteAnchor = useCallback(async (id: number) => {
    await send(`/anchors/${id}`, "DELETE");
    setAnchors((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const saveChapter = useCallback(async (id: number | null, input: ChapterInput) => {
    const { chapter } = await send<{ chapter: Chapter }>(id ? `/chapters/${id}` : "/chapters", id ? "PATCH" : "POST", input);
    setChapters((prev) => (id ? prev.map((c) => (c.id === id ? chapter : c)) : [...prev, chapter]).sort(byStart));
  }, []);
  const deleteChapter = useCallback(async (id: number) => {
    await send(`/chapters/${id}`, "DELETE");
    setChapters((prev) => prev.filter((c) => c.id !== id));
    // The DB unlinks aims from a deleted chapter; mirror it.
    setAims((prev) => prev.map((a) => (a.chapter_id === id ? { ...a, chapter_id: null } : a)));
  }, []);

  const saveAim = useCallback(async (id: number | null, input: AimInput) => {
    const { aim } = await send<{ aim: Aim }>(id ? `/aims/${id}` : "/aims", id ? "PATCH" : "POST", input);
    setAims((prev) => (id ? prev.map((a) => (a.id === id ? aim : a)) : [...prev, aim]));
  }, []);
  const deleteAim = useCallback(async (id: number) => {
    await send(`/aims/${id}`, "DELETE");
    setAims((prev) => prev.filter((a) => a.id !== id));
  }, []);

  return {
    anchors,
    chapters,
    aims,
    loaded,
    loadError,
    saveAnchor,
    deleteAnchor,
    saveChapter,
    deleteChapter,
    saveAim,
    deleteAim,
  };
}

export type Plan = ReturnType<typeof usePlan>;
