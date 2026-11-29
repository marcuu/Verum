"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { Rock } from "@/lib/types";

// "Part of …": links a journal day to the rock it belongs to. Offers the
// candidate rocks plus whatever the entry is linked to already.
export default function RockLinkSelect({
  day,
  rockId,
  candidates,
  onChange,
}: {
  day: string;
  rockId: number | null;
  candidates: Rock[];
  onChange?: (rockId: number | null) => void;
}) {
  const [value, setValue] = useState<number | null>(rockId);
  const [error, setError] = useState("");
  if (candidates.length === 0 && value === null) return null;

  async function change(next: number | null) {
    const prev = value;
    setValue(next);
    setError("");
    try {
      await api(`/entries/${day}`, { method: "PATCH", body: JSON.stringify({ rock_id: next }) });
      onChange?.(next);
    } catch {
      setValue(prev);
      setError("Couldn't link that.");
    }
  }

  const known = candidates.some((r) => r.id === value);
  return (
    <label className="rock-link">
      <span>Part of</span>
      <select
        value={value ?? ""}
        onChange={(e) => void change(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">— no rock —</option>
        {!known && value !== null && <option value={value}>linked rock</option>}
        {candidates.map((r) => (
          <option key={r.id} value={r.id}>
            {r.title}
          </option>
        ))}
      </select>
      {error && <span className="marker-error">{error}</span>}
    </label>
  );
}
