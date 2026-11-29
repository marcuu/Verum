"use client";

// One editor surface for the whole Life tab: a native <dialog> that is a
// bottom sheet on phones and a centred card on wider screens. Nothing is
// edited inline anymore — every layout opens this.

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { todayISO } from "@/lib/client";
import { MAX_LIFE_YEARS, MIN_LIFE_YEARS } from "@/lib/lifePlan";
import type { LifeSettings, LifeSettingsRow } from "@/lib/types";
import { AimForm, AnchorForm, ChapterForm } from "@/components/plan/PlanForms";
import type { Plan } from "@/components/plan/usePlan";

export type SheetState =
  | { type: "pick"; date?: string }
  | { type: "anchor"; id?: number; date?: string }
  | { type: "chapter"; id?: number; date?: string }
  | { type: "aim"; id?: number; chapterId?: number | null }
  | { type: "settings" };

const TITLES: Record<SheetState["type"], [string, string]> = {
  pick: ["Add to your plan", "Add to your plan"],
  anchor: ["New anchor", "Edit anchor"],
  chapter: ["New chapter", "Edit chapter"],
  aim: ["New aim", "Edit aim"],
  settings: ["Life settings", "Life settings"],
};

function SettingsForm({
  settings,
  onSave,
  onCancel,
}: {
  settings: LifeSettings;
  onSave: (p: Partial<LifeSettingsRow>) => Promise<unknown>;
  onCancel: () => void;
}) {
  const [dob, setDob] = useState(settings.stored.dob ?? "");
  const [years, setYears] = useState(settings.stored.life_years === null ? "" : String(settings.stored.life_years));
  const [error, setError] = useState("");
  return (
    <form
      className="sheet-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        try {
          await onSave({ dob: dob || null, life_years: years === "" ? null : Number(years) });
          onCancel();
        } catch {
          setError("Couldn't save settings.");
        }
      }}
    >
      <div className="sheet-row">
        <label>
          <span>Date of birth</span>
          <input type="date" min="1900-01-01" max={todayISO()} value={dob} onChange={(e) => setDob(e.target.value)} />
        </label>
        <label>
          <span>Horizon (years)</span>
          <input
            type="number"
            inputMode="numeric"
            min={MIN_LIFE_YEARS}
            max={MAX_LIFE_YEARS}
            placeholder={String(settings.life_years)}
            value={years}
            onChange={(e) => setYears(e.target.value)}
          />
        </label>
      </div>
      {error && <p className="marker-error">{error}</p>}
      <div className="sheet-actions">
        <span className="sheet-actions-spacer" />
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="sheet-primary">
          Save
        </button>
      </div>
    </form>
  );
}

export default function PlanSheet({
  state,
  plan,
  settings,
  onSaveSettings,
  onChange,
}: {
  state: SheetState | null;
  plan: Plan;
  settings: LifeSettings;
  onSaveSettings: (p: Partial<LifeSettingsRow>) => Promise<unknown>;
  onChange: (next: SheetState | null) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (state && !d.open) d.showModal();
    if (!state && d.open) d.close();
  }, [state]);

  const close = () => onChange(null);
  const editing = !!state && "id" in state && state.id !== undefined;
  const title = state ? TITLES[state.type][editing ? 1 : 0] : "";
  const key = state ? `${state.type}-${"id" in state ? state.id ?? "new" : ""}` : "none";

  function body() {
    if (!state) return null;
    switch (state.type) {
      case "pick":
        return (
          <div className="sheet-pick">
            {(
              [
                ["aim", "Aim", "A goal for your life — climb it, build it, learn it."],
                ["chapter", "Chapter", "An era with a name, drawn as a band on the grid."],
                ["anchor", "Anchor", "A fixed date to count towards: a birth, FIRE, a pension."],
              ] as const
            ).map(([type, label, hint]) => (
              <button
                key={type}
                type="button"
                onClick={() =>
                  onChange(
                    type === "aim"
                      ? { type }
                      : { type, date: state.date }
                  )
                }
              >
                <strong>{label}</strong>
                <span>{hint}</span>
              </button>
            ))}
          </div>
        );
      case "anchor": {
        const a = state.id !== undefined ? plan.anchors.find((x) => x.id === state.id) : undefined;
        return (
          <AnchorForm
            key={key}
            editing={!!a}
            initial={a ? { title: a.title, date: a.date, kind: a.kind, person: a.person } : { title: "", date: state.date ?? "", kind: "other", person: null }}
            onSubmit={async (v) => {
              await plan.saveAnchor(a?.id ?? null, v);
              close();
            }}
            onDelete={a ? async () => {
              await plan.deleteAnchor(a.id);
              close();
            } : undefined}
            onCancel={close}
          />
        );
      }
      case "chapter": {
        const c = state.id !== undefined ? plan.chapters.find((x) => x.id === state.id) : undefined;
        return (
          <ChapterForm
            key={key}
            editing={!!c}
            initial={c ? { title: c.title, start_date: c.start_date, end_date: c.end_date, theme: c.theme } : { title: "", start_date: state.date ?? "", end_date: null, theme: null }}
            onSubmit={async (v) => {
              await plan.saveChapter(c?.id ?? null, v);
              close();
            }}
            onDelete={c ? async () => {
              await plan.deleteChapter(c.id);
              close();
            } : undefined}
            onCancel={close}
          />
        );
      }
      case "aim": {
        const a = state.id !== undefined ? plan.aims.find((x) => x.id === state.id) : undefined;
        return (
          <>
            <AimForm
              key={key}
              editing={!!a}
              chapters={plan.chapters}
              resolved={!!a && a.status !== "open"}
              initial={
                a
                  ? { title: a.title, chapter_id: a.chapter_id, category: a.category, target_year: a.target_year, status: a.status, forecast_p: a.forecast_p }
                  : { title: "", chapter_id: state.chapterId ?? null, category: "adventure", target_year: null, status: "open", forecast_p: null }
              }
              onSubmit={async (v) => {
                await plan.saveAim(a?.id ?? null, v);
                close();
              }}
              onDelete={a ? async () => {
                await plan.deleteAim(a.id);
                close();
              } : undefined}
              onCancel={close}
            />
            {a && (
              <p className="sheet-foot">
                <a className="plan-link" href={`/aim/${a.id}`}>
                  Open this aim and its rocks →
                </a>
              </p>
            )}
          </>
        );
      }
      case "settings":
        return <SettingsForm key={key} settings={settings} onSave={onSaveSettings} onCancel={close} />;
    }
  }

  return (
    <dialog
      ref={ref}
      className="plan-sheet"
      aria-label={title}
      onClose={() => state && close()}
      onClick={(e) => {
        // Click on the backdrop (the dialog box itself, outside the panel).
        if (e.target === ref.current) close();
      }}
    >
      <div className="plan-sheet-panel">
        <header className="plan-sheet-head">
          <h2>{title}</h2>
          <button type="button" className="ghost" aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </header>
        {body()}
      </div>
    </dialog>
  );
}
