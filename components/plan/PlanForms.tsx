"use client";

// The three plan editors, shared by every Life-tab layout via PlanSheet.
// Each owns its draft, validates locally and reports through onSubmit.

import { useState } from "react";
import { MAX_AIM_TITLE } from "@/lib/aims";
import { MAX_CHAPTER_THEME, MAX_CHAPTER_TITLE } from "@/lib/chapters";
import { ANCHOR_KIND_META, MAX_ANCHOR_PERSON, MAX_ANCHOR_TITLE } from "@/lib/lifePlan";
import { ROCK_CATEGORY_META } from "@/lib/rocks";
import { AIM_STATUSES, ANCHOR_KINDS, ROCK_CATEGORIES } from "@/lib/types";
import type {
  AimInput,
  AimStatus,
  AnchorInput,
  AnchorKind,
  Chapter,
  ChapterInput,
  RockCategory,
} from "@/lib/types";
import ForecastInput from "@/components/ForecastInput";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

type Common = {
  editing: boolean;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
};

function Actions({
  editing,
  valid,
  busy,
  onCancel,
  onDelete,
  noun,
}: Common & { valid: boolean; busy: boolean; noun: string }) {
  return (
    <div className="sheet-actions">
      {editing && onDelete && (
        <button type="button" className="sheet-danger" disabled={busy} onClick={() => void onDelete()}>
          Delete
        </button>
      )}
      <span className="sheet-actions-spacer" />
      <button type="button" disabled={busy} onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" className="sheet-primary" disabled={!valid || busy}>
        {editing ? "Save" : `Add ${noun}`}
      </button>
    </div>
  );
}

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(fn: () => Promise<void>, failure: string) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch {
      setError(failure);
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export function AnchorForm({
  initial,
  onSubmit,
  ...common
}: Common & { initial: AnchorInput; onSubmit: (v: AnchorInput) => Promise<void> }) {
  const [d, setD] = useState(initial);
  const { busy, error, run } = useSubmit();
  const personLabel = ANCHOR_KIND_META[d.kind].personLabel;
  const valid = d.title.trim() !== "" && DAY.test(d.date);
  return (
    <form
      className="sheet-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid)
          void run(
            () => onSubmit({ ...d, title: d.title.trim(), person: personLabel ? d.person?.trim() || null : null }),
            "Couldn't save that anchor."
          );
      }}
    >
      <div className="sheet-kinds" role="radiogroup" aria-label="Kind">
        {ANCHOR_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={d.kind === k}
            style={{ "--chip": ANCHOR_KIND_META[k].accent } as React.CSSProperties}
            onClick={() => setD({ ...d, kind: k as AnchorKind })}
          >
            {ANCHOR_KIND_META[k].label}
          </button>
        ))}
      </div>
      <label>
        <span>Title</span>
        <input
          autoFocus
          type="text"
          maxLength={MAX_ANCHOR_TITLE}
          placeholder="e.g. Financially independent"
          value={d.title}
          onChange={(e) => setD({ ...d, title: e.target.value })}
        />
      </label>
      <div className="sheet-row">
        <label>
          <span>Date</span>
          <input type="date" min="1900-01-01" max="2200-12-31" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        </label>
        {personLabel && (
          <label>
            <span>{personLabel}</span>
            <input
              type="text"
              maxLength={MAX_ANCHOR_PERSON}
              placeholder="optional"
              value={d.person ?? ""}
              onChange={(e) => setD({ ...d, person: e.target.value })}
            />
          </label>
        )}
      </div>
      {error && <p className="marker-error">{error}</p>}
      <Actions {...common} valid={valid} busy={busy} noun="anchor" />
    </form>
  );
}

export function ChapterForm({
  initial,
  onSubmit,
  ...common
}: Common & { initial: ChapterInput; onSubmit: (v: ChapterInput) => Promise<void> }) {
  const [d, setD] = useState(initial);
  const { busy, error, run } = useSubmit();
  const inverted = !!d.end_date && DAY.test(d.end_date) && d.end_date < d.start_date;
  const valid = d.title.trim() !== "" && DAY.test(d.start_date) && (!d.end_date || DAY.test(d.end_date)) && !inverted;
  return (
    <form
      className="sheet-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid)
          void run(
            () =>
              onSubmit({
                title: d.title.trim(),
                start_date: d.start_date,
                end_date: d.end_date || null,
                theme: d.theme?.trim() || null,
              }),
            "Couldn't save that chapter."
          );
      }}
    >
      <label>
        <span>Title</span>
        <input
          autoFocus
          type="text"
          maxLength={MAX_CHAPTER_TITLE}
          placeholder="e.g. Young family"
          value={d.title}
          onChange={(e) => setD({ ...d, title: e.target.value })}
        />
      </label>
      <div className="sheet-row">
        <label>
          <span>Starts</span>
          <input type="date" value={d.start_date} onChange={(e) => setD({ ...d, start_date: e.target.value })} />
        </label>
        <label>
          <span>Ends (blank = ongoing)</span>
          <input
            type="date"
            min={d.start_date || undefined}
            value={d.end_date ?? ""}
            onChange={(e) => setD({ ...d, end_date: e.target.value || null })}
          />
        </label>
      </div>
      <label>
        <span>Theme</span>
        <input
          type="text"
          maxLength={MAX_CHAPTER_THEME}
          placeholder="What this era is about (optional)"
          value={d.theme ?? ""}
          onChange={(e) => setD({ ...d, theme: e.target.value })}
        />
      </label>
      {inverted && <p className="marker-error">End must be on or after the start.</p>}
      {error && <p className="marker-error">{error}</p>}
      <Actions {...common} valid={valid} busy={busy} noun="chapter" />
    </form>
  );
}

export function AimForm({
  initial,
  chapters,
  resolved,
  onSubmit,
  ...common
}: Common & {
  initial: AimInput;
  chapters: Chapter[];
  resolved: boolean;
  onSubmit: (v: AimInput) => Promise<void>;
}) {
  const [d, setD] = useState(initial);
  const { busy, error, run } = useSubmit();
  const valid = d.title.trim() !== "";
  return (
    <form
      className="sheet-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        const { forecast_p, ...rest } = d;
        // A resolved aim's forecast is locked server-side; don't resend it.
        const body: AimInput = resolved ? { ...rest, title: d.title.trim() } : { ...rest, forecast_p, title: d.title.trim() };
        void run(() => onSubmit(body), "Couldn't save that aim.");
      }}
    >
      <label>
        <span>Aim</span>
        <input
          autoFocus
          type="text"
          maxLength={MAX_AIM_TITLE}
          placeholder="e.g. Sleep under the stars with the kids"
          value={d.title}
          onChange={(e) => setD({ ...d, title: e.target.value })}
        />
      </label>
      <div className="sheet-kinds" role="radiogroup" aria-label="Category">
        {ROCK_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={d.category === c}
            style={{ "--chip": ROCK_CATEGORY_META[c].accent } as React.CSSProperties}
            onClick={() => setD({ ...d, category: c as RockCategory })}
          >
            {ROCK_CATEGORY_META[c].label}
          </button>
        ))}
      </div>
      <div className="sheet-row">
        <label>
          <span>By year</span>
          <input
            type="number"
            inputMode="numeric"
            min={1900}
            max={2200}
            placeholder="optional"
            value={d.target_year ?? ""}
            onChange={(e) => setD({ ...d, target_year: e.target.value ? Number(e.target.value) : null })}
          />
        </label>
        <ForecastInput value={d.forecast_p} locked={resolved} onChange={(p) => setD({ ...d, forecast_p: p })} />
      </div>
      <div className="sheet-row">
        <label>
          <span>Chapter</span>
          <select
            value={d.chapter_id ?? ""}
            onChange={(e) => setD({ ...d, chapter_id: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">—</option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        {common.editing && (
          <label>
            <span>Status</span>
            <select value={d.status} onChange={(e) => setD({ ...d, status: e.target.value as AimStatus })}>
              {AIM_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {error && <p className="marker-error">{error}</p>}
      <Actions {...common} valid={valid} busy={busy} noun="aim" />
    </form>
  );
}
