"use client";

import { useState } from "react";
import { MAX_LIFE_YEARS, MIN_LIFE_YEARS } from "@/lib/lifePlan";
import { todayISO } from "@/lib/client";
import type { LifeSettings, LifeSettingsRow } from "@/lib/types";

type Props = {
  settings: LifeSettings;
  onSave: (patch: Partial<LifeSettingsRow>) => Promise<unknown>;
};

// Date of birth and grid horizon. Blank fields fall back to the deployment's
// defaults (shown as placeholders), so the grid never disappears. Settings
// only change through this form, so its local state stays in step.
export default function LifeSettingsForm({ settings, onSave }: Props) {
  const [dob, setDob] = useState(settings.stored.dob ?? "");
  const [years, setYears] = useState(
    settings.stored.life_years === null ? "" : String(settings.stored.life_years)
  );
  const [status, setStatus] = useState("");

  async function save() {
    setStatus("");
    try {
      await onSave({ dob: dob || null, life_years: years === "" ? null : Number(years) });
      setStatus("Saved.");
    } catch {
      setStatus("Couldn't save settings.");
    }
  }

  return (
    <details className="life-settings">
      <summary>Life settings</summary>
      <form
        className="anchor-form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label>
          <span>Date of birth</span>
          <input
            type="date"
            min="1900-01-01"
            max={todayISO()}
            value={dob}
            onChange={(e) => setDob(e.target.value)}
          />
        </label>
        <label>
          <span>Horizon (years)</span>
          <input
            type="number"
            inputMode="numeric"
            min={MIN_LIFE_YEARS}
            max={MAX_LIFE_YEARS}
            placeholder={String(settings.life_years)}
            value={years}
            onChange={(e) => setYears(e.target.value)}
          />
        </label>
        <div className="anchor-form-actions">
          <button type="submit">Save settings</button>
        </div>
        {status && <div className="life-settings-status">{status}</div>}
      </form>
    </details>
  );
}
