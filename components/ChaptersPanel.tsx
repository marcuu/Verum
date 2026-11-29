"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import { chapterAccents, MAX_CHAPTER_THEME, MAX_CHAPTER_TITLE } from "@/lib/chapters";
import type { Chapter, ChapterInput } from "@/lib/types";

const EMPTY: ChapterInput = { title: "", start_date: "", end_date: null, theme: null };

type Props = {
  chapters: Chapter[];
  onCreate: (input: ChapterInput) => Promise<void>;
  onUpdate: (id: number, input: ChapterInput) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// Chapters: the eras of a life, drawn as bands across the grid.
export default function ChaptersPanel({ chapters, onCreate, onUpdate, onDelete }: Props) {
  const [draft, setDraft] = useState<ChapterInput>(EMPTY);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const accents = chapterAccents(chapters);

  const endBeforeStart =
    !!draft.end_date && DAY.test(draft.end_date) && draft.end_date < draft.start_date;
  const valid =
    draft.title.trim() !== "" &&
    DAY.test(draft.start_date) &&
    (!draft.end_date || DAY.test(draft.end_date)) &&
    !endBeforeStart;

  function reset() {
    setDraft(EMPTY);
    setEditingId(null);
    setError("");
  }

  function edit(c: Chapter) {
    setEditingId(c.id);
    setDraft({ title: c.title, start_date: c.start_date, end_date: c.end_date, theme: c.theme });
    setError("");
  }

  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    const input: ChapterInput = {
      title: draft.title.trim(),
      start_date: draft.start_date,
      end_date: draft.end_date || null,
      theme: draft.theme?.trim() || null,
    };
    try {
      if (editingId === null) await onCreate(input);
      else await onUpdate(editingId, input);
      reset();
    } catch {
      setError("Couldn't save that chapter.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    setBusy(true);
    setError("");
    try {
      await onDelete(id);
      if (editingId === id) reset();
    } catch {
      setError("Couldn't remove that chapter.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="anchors" aria-labelledby="chaptersTitle">
      <h3 id="chaptersTitle">Chapters</h3>

      {chapters.length > 0 && (
        <ul className="anchor-list">
          {chapters.map((c) => (
            <li
              key={c.id}
              style={{ "--anchor-accent": accents.get(c.id) } as CSSProperties}
              className={editingId === c.id ? "editing" : ""}
            >
              <span className="anchor-swatch" aria-hidden="true" />
              <span className="anchor-main">
                <span className="anchor-title">{c.title}</span>
                <span className="anchor-meta">
                  {c.start_date} → {c.end_date ?? "ongoing"}
                </span>
                {c.theme && <span className="chapter-theme">{c.theme}</span>}
              </span>
              <span className="anchor-actions">
                <button type="button" onClick={() => edit(c)} disabled={busy}>
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void remove(c.id)}
                  disabled={busy}
                  aria-label={`Remove ${c.title}`}
                >
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <form
        className="anchor-form"
        aria-label={editingId === null ? "Add chapter" : "Edit chapter"}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label>
          <span>Title</span>
          <input
            type="text"
            maxLength={MAX_CHAPTER_TITLE}
            placeholder="e.g. The early years, Building"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </label>
        <label>
          <span>Starts</span>
          <input
            type="date"
            min="1900-01-01"
            max="2200-12-31"
            value={draft.start_date}
            onChange={(e) => setDraft({ ...draft, start_date: e.target.value })}
          />
        </label>
        <label>
          <span>Ends (blank = ongoing)</span>
          <input
            type="date"
            min={draft.start_date || "1900-01-01"}
            max="2200-12-31"
            value={draft.end_date ?? ""}
            onChange={(e) => setDraft({ ...draft, end_date: e.target.value || null })}
          />
        </label>
        <label className="wide">
          <span>Theme (optional)</span>
          <input
            type="text"
            maxLength={MAX_CHAPTER_THEME}
            placeholder="What this era is about"
            value={draft.theme ?? ""}
            onChange={(e) => setDraft({ ...draft, theme: e.target.value })}
          />
        </label>
        <div className="anchor-form-actions">
          <button type="submit" disabled={!valid || busy}>
            {editingId === null ? "Add chapter" : "Save"}
          </button>
          {editingId !== null && (
            <button type="button" onClick={reset} disabled={busy}>
              Cancel
            </button>
          )}
        </div>
        {endBeforeStart && <div className="marker-error">End must be on or after the start.</div>}
        {error && <div className="marker-error">{error}</div>}
      </form>
    </section>
  );
}
