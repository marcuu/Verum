"use client";

// "Chance it happens": a forecast entered as a percentage, stored as 0–1.
// Locked once the thing has resolved — a forecast is only worth scoring if
// it was made before the outcome was known.
export default function ForecastInput({
  value,
  onChange,
  locked = false,
}: {
  value: number | null | undefined;
  onChange: (p: number | null) => void;
  locked?: boolean;
}) {
  const pct = value === null || value === undefined ? "" : String(Math.round(value * 100));
  return (
    <label title={locked ? "Forecasts lock once resolved" : "Your honest probability it happens"}>
      <span>Chance it happens (%){locked ? " · locked" : ""}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={100}
        step={5}
        placeholder="e.g. 70"
        disabled={locked}
        value={pct}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") return onChange(null);
          const n = Math.max(0, Math.min(100, Number(raw)));
          if (Number.isFinite(n)) onChange(n / 100);
        }}
      />
    </label>
  );
}
