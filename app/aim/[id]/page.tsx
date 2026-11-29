"use client";

// An aim and the rocks that serve it — the middle of the chain
// entry → rock → aim → chapter.

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/client";
import { MAX_AIM_TITLE } from "@/lib/aims";
import { ROCK_CATEGORY_META, ROCK_TIER_META } from "@/lib/rocks";
import { AIM_STATUSES, ROCK_CATEGORIES } from "@/lib/types";
import type { Aim, AimInput, AimStatus, Chapter, Rock, RockCategory } from "@/lib/types";
import ForecastInput from "@/components/ForecastInput";

type Detail = { aim: Aim; chapter: Chapter | null; rocks: Rock[] };

export default function AimDetail() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = Number(params.id);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [draft, setDraft] = useState<AimInput | null>(null);
  const [missing, setMissing] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) return;
    let cancelled = false;
    Promise.all([api<Detail>(`/aims/${id}`), api<Chapter[]>("/chapters").catch(() => [] as Chapter[])])
      .then(([d, c]) => {
        if (cancelled) return;
        setDetail(d);
        setChapters(c);
        setDraft({
          title: d.aim.title,
          chapter_id: d.aim.chapter_id,
          category: d.aim.category,
          target_year: d.aim.target_year,
          status: d.aim.status,
          forecast_p: d.aim.forecast_p,
        });
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (missing || !Number.isInteger(id) || id <= 0) {
    return (
      <div className="wrap plan-day">
        <p className="empty">No such aim.</p>
        <Link className="year-back" href="/?tab=life">
          <ArrowLeft size={15} aria-hidden="true" /> Life
        </Link>
      </div>
    );
  }
  if (!detail || !draft) return null;

  const { aim, chapter, rocks } = detail;
  const done = rocks.filter((r) => r.status === "done").length;

  async function save() {
    if (!draft) return;
    setStatus("");
    try {
      const { aim: next } = await api<{ aim: Aim }>(`/aims/${id}`, {
        method: "PATCH",
        body: JSON.stringify(
          aim.status === "open"
            ? { ...draft, title: draft.title.trim() }
            : { ...draft, forecast_p: undefined, title: draft.title.trim() }
        ),
      });
      setDetail((d) =>
        d ? { ...d, aim: next, chapter: chapters.find((c) => c.id === next.chapter_id) ?? null } : d
      );
      setStatus("Saved.");
    } catch {
      setStatus("Couldn't save.");
    }
  }

  async function remove() {
    try {
      await api(`/aims/${id}`, { method: "DELETE" });
      router.push("/?tab=life");
    } catch {
      setStatus("Couldn't remove.");
    }
  }

  return (
    <div className="wrap plan-day">
      <header className="year-head">
        <Link className="year-back" href="/?tab=life" aria-label="Back to Life">
          <ArrowLeft size={15} aria-hidden="true" /> Life
        </Link>
      </header>

      <h1
        className="plan-day-title rock-title"
        style={{ "--anchor-accent": ROCK_CATEGORY_META[aim.category].accent } as CSSProperties}
      >
        {aim.title}
      </h1>
      <p className="anchor-meta">
        {ROCK_CATEGORY_META[aim.category].label}
        {aim.target_year !== null && ` · by ${aim.target_year}`}
        {chapter && ` · ${chapter.title}`} · {aim.status}
        {aim.forecast_p !== null && ` · forecast ${Math.round(aim.forecast_p * 100)}%`} · {done} of{" "}
        {rocks.length} rocks done
      </p>

      <section className="plan-day-rocks" aria-label="Rocks serving this aim">
        <p className="overline">Rocks</p>
        {rocks.length === 0 ? (
          <p className="remaining-empty">
            No rocks serve this aim yet — book one on a Year view and pick this aim.
          </p>
        ) : (
          <ul className="anchor-list">
            {rocks.map((r) => (
              <li
                key={r.id}
                className={r.status === "dropped" ? "dropped" : ""}
                style={{ "--anchor-accent": ROCK_CATEGORY_META[r.category].accent } as CSSProperties}
              >
                <span className="anchor-swatch" aria-hidden="true" />
                <span className="anchor-main">
                  <Link className="anchor-title plan-link" href={`/rock/${r.id}`}>
                    {r.tier === "misogi" && "★ "}
                    {r.title}
                  </Link>
                  <span className="anchor-meta">
                    {r.start_date === r.end_date ? r.start_date : `${r.start_date} → ${r.end_date}`} ·{" "}
                    {ROCK_TIER_META[r.tier].label} · {r.status}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="life-settings">
        <summary>Edit aim</summary>
        <form
          className="anchor-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.title.trim()) void save();
          }}
        >
          <label className="wide">
            <span>Aim</span>
            <input
              type="text"
              maxLength={MAX_AIM_TITLE}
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
            <span>By year</span>
            <input
              type="number"
              min={1900}
              max={2200}
              value={draft.target_year ?? ""}
              onChange={(e) =>
                setDraft({ ...draft, target_year: e.target.value ? Number(e.target.value) : null })
              }
            />
          </label>
          <label>
            <span>Chapter</span>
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
          <ForecastInput
            value={draft.forecast_p}
            locked={aim.status !== "open"}
            onChange={(p) => setDraft({ ...draft, forecast_p: p })}
          />
          <label>
            <span>Status</span>
            <select
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as AimStatus })}
            >
              {AIM_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <div className="anchor-form-actions">
            <button type="submit" disabled={!draft.title.trim()}>
              Save
            </button>
            <button type="button" onClick={() => void remove()}>
              Remove aim
            </button>
          </div>
          {status && <div className="life-settings-status">{status}</div>}
        </form>
      </details>
    </div>
  );
}
