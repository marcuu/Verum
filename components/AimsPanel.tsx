"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import { MAX_AIM_TITLE } from "@/lib/aims";
import { ROCK_CATEGORY_META } from "@/lib/rocks";
import { ROCK_CATEGORIES } from "@/lib/types";
import type { Aim, AimInput, Chapter, RockCategory } from "@/lib/types";
import ForecastInput from "@/components/ForecastInput";

const EMPTY: AimInput = {
  title: "",
  chapter_id: null,
  category: "adventure",
  target_year: null,
  status: "open",
  forecast_p: null,
};

type Props = {
  aims: Aim[];
  chapters: Chapter[];
  onCreate: (input: AimInput) => Promise<void>;
};

// Aims: what a life is for. Each opens to its rocks; editing lives there.
export default function AimsPanel({ aims, chapters, onCreate }: Props) {
  const [draft, setDraft] = useState<AimInput>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chapterTitle = new Map(chapters.map((c) => [c.id, c.title]));

  async function submit() {
    if (!draft.title.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await onCreate({ ...draft, title: draft.title.trim() });
      setDraft(EMPTY);
    } catch {
      setError("Couldn't save that aim.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="anchors" aria-labelledby="aimsTitle">
      <h3 id="aimsTitle">Aims</h3>

      {aims.length > 0 && (
        <ul className="anchor-list">
          {aims.map((a) => (
            <li
              key={a.id}
              className={a.status === "dropped" ? "dropped" : ""}
              style={{ "--anchor-accent": ROCK_CATEGORY_META[a.category].accent } as CSSProperties}
            >
              <span className="anchor-swatch" aria-hidden="true" />
              <span className="anchor-main">
                <Link className="anchor-title plan-link" href={`/aim/${a.id}`}>
                  {a.status === "done" && "✓ "}
                  {a.title}
                </Link>
                <span className="anchor-meta">
                  {ROCK_CATEGORY_META[a.category].label}
                  {a.target_year !== null && ` · by ${a.target_year}`}
                  {a.chapter_id !== null && chapterTitle.has(a.chapter_id) &&
                    ` · ${chapterTitle.get(a.chapter_id)}`}
                  {a.forecast_p !== null && ` · ${Math.round(a.forecast_p * 100)}%`}
                  {a.status !== "open" && ` · ${a.status}`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <form
        className="anchor-form"
        aria-label="Add aim"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label className="wide">
          <span>Aim</span>
          <input
            type="text"
            maxLength={MAX_AIM_TITLE}
            placeholder="e.g. Climb in the Alps with the kids"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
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
          <span>By year (optional)</span>
          <input
            type="number"
            inputMode="numeric"
            min={1900}
            max={2200}
            value={draft.target_year ?? ""}
            onChange={(e) =>
              setDraft({ ...draft, target_year: e.target.value ? Number(e.target.value) : null })
            }
          />
        </label>
        <ForecastInput
          value={draft.forecast_p}
          onChange={(p) => setDraft({ ...draft, forecast_p: p })}
        />
        {chapters.length > 0 && (
          <label>
            <span>Chapter (optional)</span>
            <select
              value={draft.chapter_id ?? ""}
              onChange={(e) =>
                setDraft({ ...draft, chapter_id: e.target.value ? Number(e.target.value) : null })
              }
            >
              <option value="">—</option>
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="anchor-form-actions">
          <button type="submit" disabled={!draft.title.trim() || busy}>
            Add aim
          </button>
        </div>
        {error && <div className="marker-error">{error}</div>}
      </form>
    </section>
  );
}
