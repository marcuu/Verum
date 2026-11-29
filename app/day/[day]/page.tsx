"use client";

// The Day view: one day, both sides of it — what was planned (the rocks that
// touch it) and what was written. Past days and today can be written to;
// future days show the plan only.

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { api, todayISO } from "@/lib/client";
import { isValidDayString } from "@/lib/dates";
import { addDaysUTC, parseISODateUTC, toISODateUTC } from "@/lib/lifeWeeks";
import { ROCK_CATEGORY_META, ROCK_TIER_META } from "@/lib/rocks";
import { CAPTURE_PROMPT } from "@/lib/constants";
import { linkableRocks } from "@/lib/rockPrompts";
import RockLinkSelect from "@/components/RockLinkSelect";
import type { Entry, Rock } from "@/lib/types";

function shift(day: string, n: number): string {
  return toISODateUTC(addDaysUTC(parseISODateUTC(day), n));
}

function longDate(day: string): string {
  return parseISODateUTC(day).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function DayView() {
  const params = useParams<{ day: string }>();
  const day = params.day;
  const valid = isValidDayString(day) && day >= "1900-01-01" && day <= "2200-12-31";
  const today = todayISO();
  const writable = valid && day <= today;

  const [rocks, setRocks] = useState<Rock[]>([]);
  const [nearby, setNearby] = useState<Rock[]>([]);
  const [rockId, setRockId] = useState<number | null>(null);
  const [saved, setSaved] = useState("");
  const [draft, setDraft] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    Promise.all([
      api<Rock[]>(`/rocks?from=${shift(day, -7)}&to=${day}`),
      api<Entry>(`/entries/${day}`),
    ])
      .then(([r, e]) => {
        if (cancelled) return;
        setRocks(r.filter((x) => x.start_date <= day && day <= x.end_date));
        setNearby(linkableRocks(r, day));
        setRockId(e.rock_id ?? null);
        setSaved(e.text ?? "");
        setDraft(e.text ?? "");
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setStatus("Couldn't load this day.");
      });
    return () => {
      cancelled = true;
    };
  }, [valid, day]);

  async function save() {
    const text = draft.trim();
    if (!text || text === saved) return;
    setStatus("");
    try {
      await api("/entries", { method: "POST", body: JSON.stringify({ day, text }) });
      setSaved(text);
      setStatus("Saved.");
    } catch {
      setStatus("Couldn't save. Try again.");
    }
  }

  if (!valid) {
    return (
      <div className="wrap plan-day">
        <p className="empty">No such day.</p>
        <Link className="year-back" href="/?tab=life">
          <ArrowLeft size={15} aria-hidden="true" /> Life
        </Link>
      </div>
    );
  }

  const year = day.slice(0, 4);

  return (
    <div className="wrap plan-day">
      <header className="year-head">
        <Link className="year-back" href={`/plan/${year}`} aria-label={`Back to ${year}`}>
          <ArrowLeft size={15} aria-hidden="true" /> {year}
        </Link>
        <nav className="plan-nav" aria-label="Day">
          <Link href={`/day/${shift(day, -1)}`} aria-label="Previous day">
            <ChevronLeft size={16} aria-hidden="true" />
          </Link>
          <Link href={`/day/${shift(day, 1)}`} aria-label="Next day">
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        </nav>
      </header>

      <h1 className="plan-day-title">{longDate(day)}</h1>
      {day === today && <p className="overline">Today</p>}

      {rocks.length > 0 && (
        <section className="plan-day-rocks" aria-label="Planned">
          <p className="overline">Planned</p>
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
        </section>
      )}

      <section className="plan-day-entry" aria-label="Journal">
        <p className="overline">Written</p>
        {!loaded ? null : writable ? (
          <div className="capture capture-edit">
            <textarea
              className="capture-textarea"
              aria-label={`Entry for ${day}`}
              placeholder={CAPTURE_PROMPT}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void save();
                }
              }}
            />
            <div className="anchor-form-actions">
              <button
                type="button"
                onClick={() => void save()}
                disabled={!draft.trim() || draft.trim() === saved}
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <p className="remaining-empty">This day hasn&rsquo;t happened yet.</p>
        )}
        {loaded && saved && (
          <RockLinkSelect
            key={`${day}-${rockId ?? "none"}`}
            day={day}
            rockId={rockId}
            candidates={nearby}
            onChange={setRockId}
          />
        )}
        {status && <p className="life-settings-status">{status}</p>}
      </section>
    </div>
  );
}
