"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { resolveLifeSettings } from "@/lib/lifePlan";
import type { LifeSettings, LifeSettingsRow } from "@/lib/types";

// Env fallback for when the settings endpoint can't be reached, so the Life
// view still renders exactly as it did before settings existed.
function envFallback(): LifeSettings {
  return resolveLifeSettings(null, {
    dob: process.env.NEXT_PUBLIC_DOB,
    lifeYears: process.env.NEXT_PUBLIC_LIFE_YEARS,
  });
}

let cache: Promise<LifeSettings> | null = null;

function load(force = false): Promise<LifeSettings> {
  if (!cache || force) {
    cache = api<LifeSettings>("/life-settings").catch(() => {
      cache = null; // retry on next mount
      return envFallback();
    });
  }
  return cache;
}

// Shared, de-duplicated life settings for every client view (Life grid,
// counters, birthday line, year review). `null` until first load.
export function useLifeSettings() {
  const [settings, setSettings] = useState<LifeSettings | null>(null);

  useEffect(() => {
    let cancelled = false;
    load().then((s) => {
      if (!cancelled) setSettings(s);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const save = useCallback(async (patch: Partial<LifeSettingsRow>) => {
    const next = await api<LifeSettings>("/life-settings", {
      method: "PUT",
      body: JSON.stringify(patch),
    });
    cache = Promise.resolve(next);
    setSettings(next);
    return next;
  }, []);

  return { settings, save };
}
