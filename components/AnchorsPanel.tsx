"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import { ANCHOR_KIND_META, MAX_ANCHOR_PERSON, MAX_ANCHOR_TITLE } from "@/lib/lifePlan";
import { ANCHOR_KINDS } from "@/lib/types";
import type { Anchor, AnchorInput, AnchorKind } from "@/lib/types";

const EMPTY: AnchorInput = { title: "", date: "", kind: "other", person: null };

type Props = {
  anchors: Anchor[];
  onCreate: (input: AnchorInput) => Promise<void>;
  onUpdate: (id: number, input: AnchorInput) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
};

// Anchors: the fixed points of a life the plan is measured against.
export default function AnchorsPanel({ anchors, onCreate, onUpdate, onDelete }: Props) {
  const [draft, setDraft] = useState<AnchorInput>(EMPTY);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const personLabel = ANCHOR_KIND_META[draft.kind].personLabel;
  const valid = draft.title.trim() !== "" && /^\d{4}-\d{2}-\d{2}$/.test(draft.date);

  function reset() {
    setDraft(EMPTY);
    setEditingId(null);
    setError("");
  }

  function edit(a: Anchor) {
    setEditingId(a.id);
    setDraft({ title: a.title, date: a.date, kind: a.kind, person: a.person });
    setError("");
  }

  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    const input: AnchorInput = {
      ...draft,
      title: draft.title.trim(),
      person: personLabel ? draft.person?.trim() || null : null,
    };
    try {
      if (editingId === null) await onCreate(input);
      else await onUpdate(editingId, input);
      reset();
    } catch {
      setError("Couldn't save that anchor.");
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
      setError("Couldn't remove that anchor.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="anchors" aria-labelledby="anchorsTitle">
      <h3 id="anchorsTitle">Anchors</h3>

      {anchors.length > 0 && (
        <ul className="anchor-list">
          {anchors.map((a) => (
            <li
              key={a.id}
              style={{ "--anchor-accent": ANCHOR_KIND_META[a.kind].accent } as CSSProperties}
              className={editingId === a.id ? "editing" : ""}
            >
              <span className="anchor-swatch" aria-hidden="true" />
              <span className="anchor-main">
                <span className="anchor-title">{a.title}</span>
                <span className="anchor-meta">
                  {a.date} · {ANCHOR_KIND_META[a.kind].label}
                  {a.person && ` · ${a.person}`}
                </span>
              </span>
              <span className="anchor-actions">
                <button type="button" onClick={() => edit(a)} disabled={busy}>
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void remove(a.id)}
                  disabled={busy}
                  aria-label={`Remove ${a.title}`}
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
        aria-label={editingId === null ? "Add anchor" : "Edit anchor"}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label>
          <span>Title</span>
          <input
            type="text"
            maxLength={MAX_ANCHOR_TITLE}
            placeholder="e.g. First child born, Financially independent"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </label>
        <label>
          <span>Date</span>
          <input
            type="date"
            min="1900-01-01"
            max="2200-12-31"
            value={draft.date}
            onChange={(e) => setDraft({ ...draft, date: e.target.value })}
          />
        </label>
        <label>
          <span>Kind</span>
          <select
            value={draft.kind}
            onChange={(e) => setDraft({ ...draft, kind: e.target.value as AnchorKind })}
          >
            {ANCHOR_KINDS.map((k) => (
              <option key={k} value={k}>
                {ANCHOR_KIND_META[k].label}
              </option>
            ))}
          </select>
        </label>
        {personLabel && (
          <label>
            <span>{personLabel} (optional)</span>
            <input
              type="text"
              maxLength={MAX_ANCHOR_PERSON}
              value={draft.person ?? ""}
              onChange={(e) => setDraft({ ...draft, person: e.target.value })}
            />
          </label>
        )}
        <div className="anchor-form-actions">
          <button type="submit" disabled={!valid || busy}>
            {editingId === null ? "Add anchor" : "Save"}
          </button>
          {editingId !== null && (
            <button type="button" onClick={reset} disabled={busy}>
              Cancel
            </button>
          )}
        </div>
        {error && <div className="marker-error">{error}</div>}
      </form>
    </section>
  );
}
