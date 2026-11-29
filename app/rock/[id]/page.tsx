"use client";

// A rock, whole: what it is, the aim it serves, what you wanted from it,
// what actually happened, and every journal day linked to it.

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/client";
import { excerpt } from "@/lib/text";
import {
  MAX_ROCK_INTENT,
  MAX_ROCK_REFLECTION,
  ROCK_CATEGORY_META,
  ROCK_STATUS_LABEL,
  ROCK_TIER_META,
} from "@/lib/rocks";
import RockForm, { rockToInput } from "@/components/RockForm";
import type { Aim, Entry, Rock, RockInput } from "@/lib/types";

type Detail = { rock: Rock; aim: Aim | null; entries: Entry[] };

function Note({
  label,
  prompt,
  value,
  max,
  onSave,
}: {
  label: string;
  prompt: string;
  value: string | null;
  max: number;
  onSave: (v: string | null) => Promise<void>;
}) {
  const [draft, setDraft] = useState(value ?? "");
  const [status, setStatus] = useState("");
  const dirty = draft.trim() !== (value ?? "");
  return (
    <section className="rock-note">
      <p className="overline">{label}</p>
      <textarea
        className="capture-textarea"
        aria-label={label}
        maxLength={max}
        placeholder={prompt}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <div className="anchor-form-actions">
        <button
          type="button"
          disabled={!dirty}
          onClick={async () => {
            setStatus("");
            try {
              await onSave(draft.trim() || null);
              setStatus("Saved.");
            } catch {
              setStatus("Couldn't save.");
            }
          }}
        >
          Save
        </button>
        {status && <span className="life-settings-status">{status}</span>}
      </div>
    </section>
  );
}

export default function RockDetail() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [aims, setAims] = useState<Aim[]>([]);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) return;
    let cancelled = false;
    Promise.all([api<Detail>(`/rocks/${id}`), api<Aim[]>("/aims").catch(() => [] as Aim[])])
      .then(([d, a]) => {
        if (cancelled) return;
        setDetail(d);
        setAims(a);
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function patch(body: Partial<RockInput> & { intent?: string | null; reflection?: string | null }) {
    const { rock } = await api<{ rock: Rock }>(`/rocks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
    setDetail((d) => (d ? { ...d, rock, aim: aims.find((a) => a.id === rock.aim_id) ?? null } : d));
  }

  if (missing || !Number.isInteger(id) || id <= 0) {
    return (
      <div className="wrap plan-day">
        <p className="empty">No such rock.</p>
        <Link className="year-back" href="/?tab=life">
          <ArrowLeft size={15} aria-hidden="true" /> Life
        </Link>
      </div>
    );
  }
  if (!detail) return null;

  const { rock, aim, entries } = detail;
  const year = rock.start_date.slice(0, 4);

  return (
    <div className="wrap plan-day">
      <header className="year-head">
        <Link className="year-back" href={`/plan/${year}`} aria-label={`Back to ${year}`}>
          <ArrowLeft size={15} aria-hidden="true" /> {year}
        </Link>
      </header>

      <h1
        className="plan-day-title rock-title"
        style={{ "--anchor-accent": ROCK_CATEGORY_META[rock.category].accent } as CSSProperties}
      >
        {rock.tier === "misogi" && "★ "}
        {rock.title}
      </h1>
      <p className="anchor-meta">
        {rock.start_date === rock.end_date ? rock.start_date : `${rock.start_date} → ${rock.end_date}`} ·{" "}
        {ROCK_CATEGORY_META[rock.category].label} · {ROCK_TIER_META[rock.tier].label} ·{" "}
        {ROCK_STATUS_LABEL[rock.status]}
        {rock.forecast_p !== null && ` · forecast ${Math.round(rock.forecast_p * 100)}%`}
        {aim && (
          <>
            {" · serves "}
            <Link className="plan-link" href={`/aim/${aim.id}`}>
              {aim.title}
            </Link>
          </>
        )}
      </p>

      <div className="anchor-form-actions rock-actions">
        <button type="button" onClick={() => setEditing((v) => !v)}>
          {editing ? "Close" : "Edit"}
        </button>
      </div>
      {editing && (
        <RockForm
          key={rock.updated_at ?? rock.id}
          initial={rockToInput(rock)}
          aims={aims}
          editing
          onSubmit={async (input) => {
            await patch(input);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      )}

      <Note
        key={`intent-${rock.id}`}
        label="What I wanted from it"
        prompt="What do you want from this?"
        value={rock.intent}
        max={MAX_ROCK_INTENT}
        onSave={(v) => patch({ intent: v })}
      />
      <Note
        key={`reflection-${rock.id}`}
        label="What actually happened"
        prompt="What actually happened?"
        value={rock.reflection}
        max={MAX_ROCK_REFLECTION}
        onSave={(v) => patch({ reflection: v })}
      />

      <section className="plan-day-entry" aria-label="Linked journal days">
        <p className="overline">Journal</p>
        {entries.length === 0 ? (
          <p className="remaining-empty">
            No days linked yet — link an entry from its Day view.
          </p>
        ) : (
          <ul className="anchor-list">
            {entries.map((e) => (
              <li key={e.day}>
                <span className="anchor-main">
                  <Link className="anchor-title plan-link" href={`/day/${e.day}`}>
                    {e.day}
                  </Link>
                  <span className="chapter-theme">{excerpt(e.text, 140)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
