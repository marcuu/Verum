"use client";

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import { api } from "@/lib/client";
import { ROCK_CATEGORY_META } from "@/lib/rocks";
import { adventureStreak, linkableRocks, promptWindow, rockPrompts } from "@/lib/rockPrompts";
import type { RockPrompt } from "@/lib/rockPrompts";
import type { Entry, Rock } from "@/lib/types";
import RockLinkSelect from "@/components/RockLinkSelect";

function PromptCard({
  prompt,
  onAnswered,
}: {
  prompt: RockPrompt;
  onAnswered: (rock: Rock) => void;
}) {
  const { rock, kind, days } = prompt;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const lead =
    kind === "before"
      ? `${rock.title} starts ${days === 1 ? "tomorrow" : `in ${days} days`}.`
      : `${rock.title} ended ${days === 1 ? "yesterday" : `${days} days ago`}.`;
  const question = kind === "before" ? "What do you want from this?" : "What actually happened?";

  async function answer(status?: "done" | "dropped") {
    const value = text.trim();
    if (!value && !status) return;
    setBusy(true);
    setError("");
    try {
      const body: Record<string, unknown> = {};
      if (value) body[kind === "before" ? "intent" : "reflection"] = value;
      if (status) body.status = status;
      const { rock: next } = await api<{ rock: Rock }>(`/rocks/${rock.id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      onAnswered(next);
    } catch {
      setError("Couldn't save that.");
      setBusy(false);
    }
  }

  return (
    <div
      className="rock-prompt"
      style={{ "--anchor-accent": ROCK_CATEGORY_META[rock.category].accent } as CSSProperties}
    >
      <p className="rock-prompt-lead">
        <Link className="plan-link" href={`/rock/${rock.id}`}>
          {lead}
        </Link>
      </p>
      <textarea
        className="capture-textarea"
        aria-label={question}
        placeholder={question}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="anchor-form-actions">
        {kind === "before" ? (
          <button type="button" disabled={busy || !text.trim()} onClick={() => void answer()}>
            Save
          </button>
        ) : (
          <>
            <button type="button" disabled={busy} onClick={() => void answer("done")}>
              It happened
            </button>
            <button type="button" disabled={busy} onClick={() => void answer("dropped")}>
              It didn&rsquo;t
            </button>
          </>
        )}
      </div>
      {error && <div className="marker-error">{error}</div>}
    </div>
  );
}

// The plan's voice on Today: prompts before and after rocks, the adventure
// streak alongside the writing streak, and linking today to a rock.
export default function TodayPlan({ today, todayEntry }: { today: string; todayEntry: Entry | null }) {
  const [rocks, setRocks] = useState<Rock[]>([]);

  useEffect(() => {
    let cancelled = false;
    const { from, to } = promptWindow(today);
    api<Rock[]>(`/rocks?from=${from}&to=${to}`)
      .then((r) => {
        if (!cancelled) setRocks(r);
      })
      .catch(() => {
        /* the plan is additive: Today works without it */
      });
    return () => {
      cancelled = true;
    };
  }, [today]);

  const prompts = useMemo(() => rockPrompts(rocks, today), [rocks, today]);
  const streak = useMemo(() => adventureStreak(rocks, today), [rocks, today]);
  const linkable = useMemo(() => linkableRocks(rocks, today), [rocks, today]);

  const replace = (next: Rock) => setRocks((prev) => prev.map((r) => (r.id === next.id ? next : r)));

  return (
    <>
      {streak.current >= 1 && (
        <div className="streak adventure-streak" role="status" aria-label={`${streak.current}-month adventure streak`}>
          <span>
            <span className="streak-num">{streak.current}</span>-month adventure streak
            {!streak.thisMonth && " · this month's still open"}
          </span>
        </div>
      )}
      {todayEntry && (
        <RockLinkSelect
          key={todayEntry.rock_id ?? "none"}
          day={today}
          rockId={todayEntry.rock_id ?? null}
          candidates={linkable}
        />
      )}
      {prompts.map((p) => (
        <PromptCard key={`${p.kind}-${p.rock.id}`} prompt={p} onAnswered={replace} />
      ))}
    </>
  );
}
