"use client";

// The annual review (December): look back, then book forward.
//   1. Score the year's rocks — did each happen?
//   2. Update aims — done, dropped, or still open.
//   3. Confirm the current chapter — still in it, or a new one begins.
//   4. Draft next year's rocks from the aims still open.

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { api, todayISO } from "@/lib/client";
import { chapterAt } from "@/lib/chapters";
import { brierScore, collectForecasts } from "@/lib/forecast";
import { ROCK_CATEGORY_META, ROCK_TIER_META } from "@/lib/rocks";
import { firstSaturday, rocksToScore } from "@/lib/review";
import { MONTHS, isValidYear, weekendStats } from "@/lib/yearPlan";
import { ROCK_TIERS } from "@/lib/types";
import type { Aim, AimStatus, Chapter, Rock, RockStatus, RockTier } from "@/lib/types";

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="review-step" aria-labelledby={`step${n}`}>
      <h3 id={`step${n}`}>
        <span className="review-step-n">{n}</span> {title}
      </h3>
      {children}
    </section>
  );
}

function DraftRow({ aim, year, onBooked }: { aim: Aim; year: number; onBooked: (r: Rock) => void }) {
  const [title, setTitle] = useState(aim.title);
  const [month, setMonth] = useState(0);
  const [tier, setTier] = useState<RockTier>("monthly");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function book() {
    setBusy(true);
    setError("");
    const day = firstSaturday(year, month);
    try {
      const { rock } = await api<{ rock: Rock }>("/rocks", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          start_date: day,
          end_date: day,
          category: aim.category,
          tier,
          aim_id: aim.id,
        }),
      });
      onBooked(rock);
    } catch {
      setError("Couldn't book that.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="review-draft" style={{ "--anchor-accent": ROCK_CATEGORY_META[aim.category].accent } as CSSProperties}>
      <span className="anchor-swatch" aria-hidden="true" />
      <input type="text" aria-label="Rock title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
      <select aria-label="Month" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
        {MONTHS.map((m, i) => (
          <option key={m} value={i}>
            {m}
          </option>
        ))}
      </select>
      <select aria-label="Tier" value={tier} onChange={(e) => setTier(e.target.value as RockTier)}>
        {ROCK_TIERS.map((t) => (
          <option key={t} value={t}>
            {ROCK_TIER_META[t].label}
          </option>
        ))}
      </select>
      <button type="button" disabled={busy || !title.trim()} onClick={() => void book()}>
        Book
      </button>
      {error && <span className="marker-error">{error}</span>}
    </li>
  );
}

export default function AnnualReview() {
  const params = useParams<{ year: string }>();
  const year = Number(params.year);
  const valid = isValidYear(year) && isValidYear(year + 1);
  const today = todayISO();

  const [rocks, setRocks] = useState<Rock[]>([]);
  const [aims, setAims] = useState<Aim[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [booked, setBooked] = useState<Rock[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [chapterConfirmed, setChapterConfirmed] = useState(false);
  const [newChapter, setNewChapter] = useState({ title: "", start: `${year + 1}-01-01` });

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    Promise.all([
      api<Rock[]>(`/rocks?from=${year}-01-01&to=${year + 1}-12-31`),
      api<Aim[]>("/aims"),
      api<Chapter[]>("/chapters"),
    ])
      .then(([r, a, c]) => {
        if (cancelled) return;
        setRocks(r);
        setAims(a);
        setChapters(c);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load the year.");
      });
    return () => {
      cancelled = true;
    };
  }, [valid, year]);

  const yearRocks = useMemo(
    () => rocks.filter((r) => r.start_date <= `${year}-12-31` && r.end_date >= `${year}-01-01`),
    [rocks, year]
  );
  const toScore = rocksToScore(rocks, year, today);
  const stats = weekendStats(year, yearRocks, today);
  const done = yearRocks.filter((r) => r.status === "done").length;
  const dropped = yearRocks.filter((r) => r.status === "dropped").length;
  const forecasts = collectForecasts(rocks, aims).filter((f) => f.year === year);
  const brier = brierScore(forecasts);
  const openAims = aims.filter((a) => a.status === "open");
  const reviewDay = today < `${year}-12-31` ? today : `${year}-12-31`;
  const current = chapterAt(chapters, reviewDay);

  async function setRockStatus(r: Rock, status: RockStatus) {
    setError("");
    try {
      const { rock } = await api<{ rock: Rock }>(`/rocks/${r.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setRocks((prev) => prev.map((x) => (x.id === rock.id ? rock : x)));
    } catch {
      setError("Couldn't update that rock.");
    }
  }

  async function setAimStatus(a: Aim, status: AimStatus) {
    setError("");
    try {
      const { aim } = await api<{ aim: Aim }>(`/aims/${a.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setAims((prev) => prev.map((x) => (x.id === aim.id ? aim : x)));
    } catch {
      setError("Couldn't update that aim.");
    }
  }

  async function closeChapterAndStart() {
    if (!current) return;
    setError("");
    try {
      const start = newChapter.start;
      const end = new Date(Date.parse(start) - 86_400_000).toISOString().slice(0, 10);
      const [{ chapter: closed }, created] = await Promise.all([
        api<{ chapter: Chapter }>(`/chapters/${current.id}`, {
          method: "PATCH",
          body: JSON.stringify({ end_date: end < current.start_date ? current.start_date : end }),
        }),
        newChapter.title.trim()
          ? api<{ chapter: Chapter }>("/chapters", {
              method: "POST",
              body: JSON.stringify({ title: newChapter.title.trim(), start_date: start }),
            })
          : Promise.resolve(null),
      ]);
      setChapters((prev) => [...prev.map((c) => (c.id === closed.id ? closed : c)), ...(created ? [created.chapter] : [])]);
      setChapterConfirmed(true);
    } catch {
      setError("Couldn't update chapters.");
    }
  }

  if (!valid) {
    return (
      <div className="wrap plan-day">
        <p className="empty">No such year.</p>
      </div>
    );
  }

  return (
    <div className="wrap plan-day review">
      <header className="year-head">
        <Link className="year-back" href={`/plan/${year}`} aria-label={`Back to ${year}`}>
          <ArrowLeft size={15} aria-hidden="true" /> {year}
        </Link>
      </header>
      <h1 className="plan-day-title">{year} in review</h1>
      {loaded && (
        <p className="plan-counter">
          {done} rocks done · {dropped} dropped · {stats.booked} of {stats.total} weekends booked
          {brier !== null && ` · Brier ${brier.toFixed(3)} on ${forecasts.length}`}
        </p>
      )}
      {error && <p className="marker-error">{error}</p>}

      {loaded && (
        <>
          <Step n={1} title="Score the year's rocks">
            {toScore.length === 0 ? (
              <p className="remaining-empty">Every rock that&rsquo;s over has a verdict.</p>
            ) : (
              <ul className="anchor-list">
                {toScore.map((r) => (
                  <li key={r.id} style={{ "--anchor-accent": ROCK_CATEGORY_META[r.category].accent } as CSSProperties}>
                    <span className="anchor-swatch" aria-hidden="true" />
                    <span className="anchor-main">
                      <Link className="anchor-title plan-link" href={`/rock/${r.id}`}>
                        {r.title}
                      </Link>
                      <span className="anchor-meta">
                        {r.start_date === r.end_date ? r.start_date : `${r.start_date} → ${r.end_date}`}
                        {r.forecast_p !== null && ` · you said ${Math.round(r.forecast_p * 100)}%`}
                      </span>
                    </span>
                    <span className="anchor-actions">
                      <button type="button" onClick={() => void setRockStatus(r, "done")}>
                        Happened
                      </button>
                      <button type="button" onClick={() => void setRockStatus(r, "dropped")}>
                        Didn&rsquo;t
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Step>

          <Step n={2} title="Update aims">
            {openAims.length === 0 ? (
              <p className="remaining-empty">No open aims. Add some on the Life tab.</p>
            ) : (
              <ul className="anchor-list">
                {openAims.map((a) => {
                  const served = yearRocks.filter((r) => r.aim_id === a.id && r.status === "done").length;
                  return (
                    <li key={a.id} style={{ "--anchor-accent": ROCK_CATEGORY_META[a.category].accent } as CSSProperties}>
                      <span className="anchor-swatch" aria-hidden="true" />
                      <span className="anchor-main">
                        <Link className="anchor-title plan-link" href={`/aim/${a.id}`}>
                          {a.title}
                        </Link>
                        <span className="anchor-meta">
                          {served} rock{served === 1 ? "" : "s"} done for it in {year}
                          {a.target_year !== null && ` · by ${a.target_year}`}
                          {a.forecast_p !== null && ` · ${Math.round(a.forecast_p * 100)}%`}
                        </span>
                      </span>
                      <span className="anchor-actions">
                        <button type="button" onClick={() => void setAimStatus(a, "done")}>
                          Done
                        </button>
                        <button type="button" onClick={() => void setAimStatus(a, "dropped")}>
                          Drop
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Step>

          <Step n={3} title="Confirm the current chapter">
            {!current ? (
              <p className="remaining-empty">
                No chapter covers {reviewDay}. Name the era you&rsquo;re in on the Life tab.
              </p>
            ) : chapterConfirmed ? (
              <p className="remaining-empty">Confirmed.</p>
            ) : (
              <>
                <p className="review-chapter">
                  You&rsquo;re in <strong>{current.title}</strong> (since {current.start_date}
                  {current.end_date ? `, until ${current.end_date}` : ""}).
                  {current.theme && <span className="chapter-theme"> {current.theme}</span>}
                </p>
                <div className="anchor-form-actions">
                  <button type="button" onClick={() => setChapterConfirmed(true)}>
                    Still in it
                  </button>
                </div>
                <form
                  className="anchor-form"
                  aria-label="Begin a new chapter"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void closeChapterAndStart();
                  }}
                >
                  <label>
                    <span>New chapter (closes this one the day before)</span>
                    <input
                      type="text"
                      maxLength={60}
                      placeholder="Title of the next era"
                      value={newChapter.title}
                      onChange={(e) => setNewChapter({ ...newChapter, title: e.target.value })}
                    />
                  </label>
                  <label>
                    <span>Begins</span>
                    <input
                      type="date"
                      value={newChapter.start}
                      min={current.start_date}
                      onChange={(e) => setNewChapter({ ...newChapter, start: e.target.value })}
                    />
                  </label>
                  <div className="anchor-form-actions">
                    <button type="submit" disabled={!newChapter.title.trim() || !newChapter.start}>
                      Begin new chapter
                    </button>
                  </div>
                </form>
              </>
            )}
          </Step>

          <Step n={4} title={`Draft ${year + 1}'s rocks from open aims`}>
            {openAims.length === 0 ? (
              <p className="remaining-empty">No open aims to draft from.</p>
            ) : (
              <ul className="anchor-list review-drafts">
                {openAims.map((a) => (
                  <DraftRow key={a.id} aim={a} year={year + 1} onBooked={(r) => setBooked((b) => [...b, r])} />
                ))}
              </ul>
            )}
            {booked.length > 0 && (
              <p className="life-settings-status">
                Booked {booked.length}: {booked.map((r) => r.title).join(", ")}.
              </p>
            )}
            <p>
              <Link className="plan-link" href={`/plan/${year + 1}`}>
                Open {year + 1} to place them properly →
              </Link>
            </p>
          </Step>
        </>
      )}
    </div>
  );
}
