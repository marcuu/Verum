"use client";

import type { RemainingModel } from "@/lib/lifeCounters";

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString()} ${n === 1 ? one : many}`;
}

// The "Remaining" counters: how much of the things that matter is left.
export default function RemainingPanel({ model }: { model: RemainingModel }) {
  const { children, allChildren, countdowns, fire, pension } = model;
  const future = countdowns.filter((c) => !c.past);
  const milestones = [...fire, ...pension];

  if (countdowns.length === 0) {
    return (
      <section className="remaining" aria-labelledby="remainingTitle">
        <h3 id="remainingTitle">Remaining</h3>
        <p className="remaining-empty">
          Add anchors below — a child&rsquo;s birth, a FIRE date, a pension age —
          and this counts what&rsquo;s left.
        </p>
      </section>
    );
  }

  return (
    <section className="remaining" aria-labelledby="remainingTitle">
      <h3 id="remainingTitle">Remaining</h3>

      {children.length > 0 && (
        <div className="remaining-group">
          <p className="overline">Summers at home</p>
          <ul>
            {children.map((c) => (
              <li key={c.anchorId}>
                <span className="remaining-n">{c.summers}</span>
                <span className="remaining-label">
                  with {c.name}
                  {c.unborn && " (not yet born)"}
                  {c.lastSummer !== null && (
                    <span className="remaining-sub"> · last {c.lastSummer}</span>
                  )}
                </span>
              </li>
            ))}
            {allChildren && (
              <li>
                <span className="remaining-n">{allChildren.summers}</span>
                <span className="remaining-label">
                  with everyone at home
                  {allChildren.lastSummer !== null && (
                    <span className="remaining-sub"> · last {allChildren.lastSummer}</span>
                  )}
                </span>
              </li>
            )}
          </ul>
        </div>
      )}

      {milestones.length > 0 && (
        <div className="remaining-group">
          <p className="overline">Until</p>
          <ul>
            {milestones.map((c) => (
              <li key={c.anchorId}>
                <span className="remaining-n">
                  {c.past ? "—" : c.weekends.toLocaleString()}
                </span>
                <span className="remaining-label">
                  {c.past
                    ? `${c.title} has passed`
                    : `weekends until ${c.title}`}
                  {!c.past && (
                    <span className="remaining-sub"> · {plural(c.weeks, "week")}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {future.length > 0 && (
        <div className="remaining-group">
          <p className="overline">Christmases until</p>
          <ul>
            {future.map((c) => (
              <li key={c.anchorId}>
                <span className="remaining-n">{c.christmases}</span>
                <span className="remaining-label">
                  {c.title}
                  <span className="remaining-sub"> · {c.date}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
