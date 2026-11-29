"use client";

// Option 1 — Almanac. Story-first: what's left as a row of large figures,
// the grid, then the life told as chapters with their aims and anchors.

import type { CSSProperties } from "react";
import { Plus } from "lucide-react";
import { chapterAccents } from "@/lib/chapters";
import { storyGroups } from "@/lib/planViews";
import type { Highlight } from "@/lib/planViews";
import type { ViewProps } from "@/components/plan/types";
import { AimGlyph, AnchorGlyph, HighlightTile, aimMeta, chapterSpan } from "@/components/plan/bits";

export default function AlmanacView({ plan, highlights, grid, open }: ViewProps & { highlights: Highlight[] }) {
  const groups = storyGroups(plan.chapters, plan.anchors, plan.aims);
  const accents = chapterAccents(plan.chapters);

  return (
    <div className="almanac">
      <section className="almanac-hero" aria-label="What's left">
        {highlights.length === 0 ? (
          <button type="button" className="hl-empty" onClick={() => open({ type: "anchor" })}>
            Add an anchor — a child&rsquo;s birth, a FIRE date — and this counts what&rsquo;s left.
          </button>
        ) : (
          <div className="hl-row">
            {highlights.map((h) => (
              <HighlightTile key={h.key} h={h} />
            ))}
          </div>
        )}
      </section>

      {grid}

      <section className="story" aria-labelledby="storyTitle">
        <header className="story-head">
          <h3 id="storyTitle">Your life in chapters</h3>
          <button type="button" className="pill" onClick={() => open({ type: "pick" })}>
            <Plus size={14} aria-hidden="true" /> Add
          </button>
        </header>

        {groups.length === 0 && (
          <p className="remaining-empty">
            Name the eras of your life — then add aims and anchors to them.
          </p>
        )}

        {groups.map(({ chapter, items }) => (
          <article
            key={chapter?.id ?? "loose"}
            className={"story-chapter" + (chapter ? "" : " story-chapter--loose")}
            style={chapter ? ({ "--chapter-accent": accents.get(chapter.id) } as CSSProperties) : undefined}
          >
            {chapter ? (
              <button type="button" className="story-chapter-head" onClick={() => open({ type: "chapter", id: chapter.id })}>
                <span className="story-span">{chapterSpan(chapter)}</span>
                <span className="story-title">{chapter.title}</span>
                {chapter.theme && <span className="story-theme">{chapter.theme}</span>}
              </button>
            ) : (
              <div className="story-chapter-head">
                <span className="story-title">Outside any chapter</span>
              </div>
            )}
            {items.length > 0 && (
              <ul className="story-items">
                {items.map((it) => (
                  <li key={`${it.kind}-${it.id}`}>
                    <button type="button" onClick={() => open({ type: it.kind, id: it.id })}>
                      {it.kind === "anchor" ? <AnchorGlyph anchor={it.anchor} /> : <AimGlyph aim={it.aim} />}
                      <span className="story-item-title">{it.kind === "anchor" ? it.anchor.title : it.aim.title}</span>
                      <span className="story-item-meta">
                        {it.kind === "anchor" ? it.anchor.date : aimMeta(it.aim)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {chapter && (
              <button type="button" className="story-add" onClick={() => open({ type: "aim", chapterId: chapter.id })}>
                + aim in {chapter.title}
              </button>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
