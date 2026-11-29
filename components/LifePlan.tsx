"use client";

// The Life tab. Three layouts over the same plan, switchable at the top and
// remembered on this device:
//   • Almanac — what's left as large figures, then life as chapters
//   • Ledger  — one line of counts, then one list at a time behind tabs
//   • Map     — layer chips, and planning directly on the grid
// Every edit goes through one sheet (PlanSheet); nothing is inline.

import { useMemo, useState } from "react";
import { Settings2 } from "lucide-react";
import { todayISO } from "@/lib/client";
import { buildRemaining } from "@/lib/lifeCounters";
import { DEFAULT_LAYOUT, LAYOUT_META, LIFE_LAYOUTS, isLifeLayout, remainingHighlights } from "@/lib/planViews";
import type { LifeLayout } from "@/lib/planViews";
import { useLifeSettings } from "@/lib/useLifeSettings";
import type { Entry } from "@/lib/types";
import LifeCalendar from "@/components/LifeCalendar";
import PlanSheet from "@/components/plan/PlanSheet";
import type { SheetState } from "@/components/plan/PlanSheet";
import { usePlan } from "@/components/plan/usePlan";
import AlmanacView from "@/components/plan/AlmanacView";
import LedgerView from "@/components/plan/LedgerView";
import MapView from "@/components/plan/MapView";
import type { MapState } from "@/components/plan/MapView";

const LAYOUT_KEY = "verum.lifeLayout";

function readLayout(): LifeLayout {
  try {
    const v = window.localStorage.getItem(LAYOUT_KEY);
    return isLifeLayout(v) ? v : DEFAULT_LAYOUT;
  } catch {
    return DEFAULT_LAYOUT;
  }
}

export default function LifePlan({ entries }: { entries: Entry[] }) {
  const { settings, save } = useLifeSettings();
  const plan = usePlan();
  // Lazy read is hydration-safe here: this component renders nothing until
  // settings have loaded client-side, so server and first client render
  // both output null whatever the stored layout is.
  const [layout, setLayoutState] = useState<LifeLayout>(() =>
    typeof window === "undefined" ? DEFAULT_LAYOUT : readLayout()
  );
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [mapState, setMapState] = useState<MapState>({
    layers: { chapters: true, anchors: true, markers: true },
    mode: "lived",
  });

  function setLayout(l: LifeLayout) {
    setLayoutState(l);
    try {
      window.localStorage.setItem(LAYOUT_KEY, l);
    } catch {
      /* private mode etc.: the choice just won't persist */
    }
  }

  const highlights = useMemo(
    () => remainingHighlights(buildRemaining(plan.anchors, todayISO())),
    [plan.anchors]
  );

  if (!settings) return null;

  const grid = (
    <LifeCalendar
      entries={entries}
      dob={settings.dob}
      lifeYears={settings.life_years}
      anchors={plan.anchors}
      chapters={plan.chapters}
      layers={layout === "map" ? mapState.layers : undefined}
      mode={layout === "map" ? mapState.mode : undefined}
      onPlanAt={(date, type) => setSheet({ type, date })}
      onEditPlan={(type, id) => setSheet({ type, id })}
    />
  );
  const viewProps = { plan, grid, open: setSheet, highlights };

  return (
    <div className={`life-plan life-plan--${layout}`}>
      <div className="layout-bar">
        <div className="layout-switch" role="radiogroup" aria-label="Life layout">
          {LIFE_LAYOUTS.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={layout === l}
              title={LAYOUT_META[l].hint}
              onClick={() => setLayout(l)}
            >
              {LAYOUT_META[l].label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="ghost layout-settings"
          aria-label="Life settings"
          title="Life settings"
          onClick={() => setSheet({ type: "settings" })}
        >
          <Settings2 size={17} />
        </button>
      </div>

      {plan.loadError && <p className="marker-error">Couldn&rsquo;t load the life plan.</p>}

      {layout === "almanac" && <AlmanacView {...viewProps} />}
      {layout === "ledger" && <LedgerView {...viewProps} />}
      {layout === "map" && <MapView {...viewProps} state={mapState} onState={setMapState} />}

      <PlanSheet state={sheet} plan={plan} settings={settings} onSaveSettings={save} onChange={setSheet} />
    </div>
  );
}
