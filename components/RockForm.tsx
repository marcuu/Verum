"use client";

import { useState } from "react";
import { MAX_ROCK_TITLE, ROCK_CATEGORY_META, ROCK_STATUS_LABEL, ROCK_TIER_META } from "@/lib/rocks";
import { ROCK_CATEGORIES, ROCK_STATUSES, ROCK_TIERS } from "@/lib/types";
import ForecastInput from "@/components/ForecastInput";
import type { Aim, Rock, RockCategory, RockInput, RockStatus, RockTier } from "@/lib/types";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function emptyRock(defaultDate = ""): RockInput {
  return {
    title: "",
    start_date: defaultDate,
    end_date: defaultDate,
    category: "adventure",
    tier: "monthly",
    status: "planned",
    aim_id: null,
    forecast_p: null,
  };
}

export function rockToInput(r: Rock): RockInput {
  return {
    title: r.title,
    start_date: r.start_date,
    end_date: r.end_date,
    category: r.category,
    tier: r.tier,
    status: r.status,
    aim_id: r.aim_id,
    forecast_p: r.forecast_p,
  };
}

type Props = {
  initial: RockInput;
  aims?: Aim[];
  editing: boolean;
  onSubmit: (input: RockInput) => Promise<void>;
  onCancel?: () => void;
  onDelete?: () => Promise<void>;
};

// Add or edit one rock. Keyed by the caller so switching rocks resets it.
export default function RockForm({ initial, aims = [], editing, onSubmit, onCancel, onDelete }: Props) {
  const [draft, setDraft] = useState<RockInput>(initial);
  // Locked if it was already resolved when the form opened.
  const forecastLocked = initial.status !== "planned";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const endBeforeStart =
    DAY.test(draft.start_date) && DAY.test(draft.end_date) && draft.end_date < draft.start_date;
  const valid =
    draft.title.trim() !== "" &&
    DAY.test(draft.start_date) &&
    DAY.test(draft.end_date) &&
    !endBeforeStart;

  async function run(fn: () => Promise<void>, failure: string) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="anchor-form rock-form"
      aria-label={editing ? "Edit rock" : "Add rock"}
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !busy)
          void run(
            () => {
              const { forecast_p, ...rest } = draft;
              // Never send a locked forecast back: the API refuses changes.
              return onSubmit(
                forecastLocked ? { ...rest, title: draft.title.trim() } : { ...rest, forecast_p, title: draft.title.trim() }
              );
            },
            "Couldn't save that rock."
          );
      }}
    >
      <label className="wide">
        <span>Title</span>
        <input
          type="text"
          maxLength={MAX_ROCK_TITLE}
          placeholder="e.g. Three peaks, Week in the Lakes"
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
      </label>
      <label>
        <span>Starts</span>
        <input
          type="date"
          value={draft.start_date}
          onChange={(e) => {
            const start = e.target.value;
            // Keep a single-day rock single-day while the start moves.
            const end =
              !draft.end_date || draft.end_date === draft.start_date || draft.end_date < start
                ? start
                : draft.end_date;
            setDraft({ ...draft, start_date: start, end_date: end });
          }}
        />
      </label>
      <label>
        <span>Ends</span>
        <input
          type="date"
          min={draft.start_date || undefined}
          value={draft.end_date}
          onChange={(e) => setDraft({ ...draft, end_date: e.target.value })}
        />
      </label>
      <label>
        <span>Category</span>
        <select
          value={draft.category}
          onChange={(e) => setDraft({ ...draft, category: e.target.value as RockCategory })}
        >
          {ROCK_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {ROCK_CATEGORY_META[c].label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Tier</span>
        <select
          value={draft.tier}
          title={ROCK_TIER_META[draft.tier].hint}
          onChange={(e) => setDraft({ ...draft, tier: e.target.value as RockTier })}
        >
          {ROCK_TIERS.map((t) => (
            <option key={t} value={t}>
              {ROCK_TIER_META[t].label}
            </option>
          ))}
        </select>
      </label>
      {aims.length > 0 && (
        <label>
          <span>Serves aim</span>
          <select
            value={draft.aim_id ?? ""}
            onChange={(e) =>
              setDraft({ ...draft, aim_id: e.target.value ? Number(e.target.value) : null })
            }
          >
            <option value="">—</option>
            {aims
              .filter((a) => a.status === "open" || a.id === draft.aim_id)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
          </select>
        </label>
      )}
      <ForecastInput
        value={draft.forecast_p}
        locked={forecastLocked}
        onChange={(p) => setDraft({ ...draft, forecast_p: p })}
      />
      {editing && (
        <label>
          <span>Status</span>
          <select
            value={draft.status}
            onChange={(e) => setDraft({ ...draft, status: e.target.value as RockStatus })}
          >
            {ROCK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ROCK_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="anchor-form-actions">
        <button type="submit" disabled={!valid || busy}>
          {editing ? "Save" : "Book rock"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(onDelete, "Couldn't remove that rock.")}
          >
            Remove
          </button>
        )}
      </div>
      {endBeforeStart && <div className="marker-error">End must be on or after the start.</div>}
      {error && <div className="marker-error">{error}</div>}
    </form>
  );
}
