"use client";

import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useState } from "react";

/**
 * Building blocks of the architecture diagrams. Every colour is a CSS variable from globals.css,
 * so the diagrams follow the light and dark themes without any code of their own.
 */

export type Tone = "entry" | "wire" | "engine" | "agents" | "services" | "domain" | "ext" | "side";

export const TONE: Record<Tone, string> = {
  entry: "var(--c2)",
  wire: "var(--seat-4)",
  engine: "var(--seat-1)",
  agents: "var(--seat-2)",
  services: "var(--seat-3)",
  domain: "var(--brass)",
  ext: "var(--bot)",
  side: "var(--muted)",
};

export const toneStyle = (tone: Tone): CSSProperties => ({ ["--tone" as string]: TONE[tone] }) as CSSProperties;

export type Box = { x: number; y: number; w: number; h: number };

/** A point on a box edge: side + position along it (0..1). */
export function anchor(b: Box, side: "top" | "bottom" | "left" | "right", t = 0.5): [number, number] {
  if (side === "top") return [b.x + b.w * t, b.y];
  if (side === "bottom") return [b.x + b.w * t, b.y + b.h];
  if (side === "left") return [b.x, b.y + b.h * t];
  return [b.x + b.w, b.y + b.h * t];
}

/** Orthogonal polyline with softly rounded corners. */
export function polyline(points: [number, number][], radius = 8): string {
  if (points.length < 2) return "";
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1];
    const [cx, cy] = points[i];
    const [nx, ny] = points[i + 1];
    const r1 = Math.min(radius, Math.hypot(cx - px, cy - py) / 2);
    const r2 = Math.min(radius, Math.hypot(nx - cx, ny - cy) / 2);
    const ax = cx - (Math.sign(cx - px) * r1 || 0);
    const ay = cy - (Math.sign(cy - py) * r1 || 0);
    const bx = cx + (Math.sign(nx - cx) * r2 || 0);
    const by = cy + (Math.sign(ny - cy) * r2 || 0);
    d += ` L${ax},${ay} Q${cx},${cy} ${bx},${by}`;
  }
  const last = points[points.length - 1];
  return `${d} L${last[0]},${last[1]}`;
}

/** Arrow heads. Each state has its own marker because a marker cannot inherit the line colour. */
export function Markers({ id }: { id: string }) {
  const states = ["base", "out", "in", "io", "flow"];
  return (
    <defs>
      {states.map((s) => (
        <marker key={s} id={`${id}-arrow-${s}`} className={`dg-mk dg-mk-${s}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" />
        </marker>
      ))}
      {states.map((s) => (
        <marker key={`t${s}`} id={`${id}-tri-${s}`} className={`dg-mk-hollow dg-mk-${s}`} viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
          <path d="M1,1 L11,6 L1,11 z" />
        </marker>
      ))}
      {states.map((s) => (
        <marker key={`d${s}`} id={`${id}-dia-${s}`} className={`dg-mk dg-mk-${s}`} viewBox="0 0 14 10" refX="1" refY="5" markerWidth="12" markerHeight="9" orient="auto-start-reverse">
          <path d="M1,5 L7,1 L13,5 L7,9 z" />
        </marker>
      ))}
    </defs>
  );
}

/** Keyboard + pointer handlers for a selectable SVG element. */
export function selectable(key: string, onHover: (k: string | null) => void, onPick: (k: string) => void) {
  return {
    tabIndex: 0,
    role: "button" as const,
    onMouseEnter: () => onHover(key),
    onMouseLeave: () => onHover(null),
    onFocus: () => onHover(key),
    onBlur: () => onHover(null),
    onClick: () => onPick(key),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onPick(key);
      }
    },
  };
}

/**
 * Frame around every diagram: title, legend, the drawing (scrolls sideways on narrow screens) and
 * a detail panel. "Full screen" lays the same figure over the whole window, for reading or presenting.
 */
export function Figure({ title, subtitle, legend, children, panel }: { title: string; subtitle?: string; legend?: ReactNode; children: ReactNode; panel?: ReactNode }) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!full) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [full]);
  return (
    <figure className={`dg my-7 overflow-hidden rounded-xl border border-border bg-surface ${full ? "dg-full" : ""}`}>
      <figcaption className="flex items-start gap-4 border-b border-border bg-raised px-5 py-3">
        <span className="flex flex-1 flex-col gap-1">
          <span className="text-[16px] font-bold text-ink">{title}</span>
          {subtitle && <span className="text-[13px] leading-6 text-muted">{subtitle}</span>}
        </span>
        <button type="button" className="dg-btn shrink-0" onClick={() => setFull((f) => !f)} aria-pressed={full}>
          {full ? "بستن (Esc)" : "تمام‌صفحه"}
        </button>
      </figcaption>
      {legend && <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-b border-rule px-5 py-2.5 text-[12.5px] text-muted">{legend}</div>}
      <div className="dg-scroll overflow-x-auto" dir="ltr">
        {children}
      </div>
      {panel && <div className="border-t border-border bg-raised px-5 py-4">{panel}</div>}
    </figure>
  );
}

/** Small legend line sample. */
export function LegendLine({ kind, label }: { kind: "out" | "in" | "io" | "flow" | "base" | "inherit" | "realize" | "has" | "creates" | "calls" | "returns"; label: string }) {
  const dashed = kind === "in" || kind === "io" || kind === "realize" || kind === "creates" || kind === "returns";
  const cls = kind === "inherit" || kind === "realize" || kind === "has" || kind === "calls" ? "base" : kind === "creates" ? "flow" : kind === "returns" ? "base" : kind;
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="44" height="14" aria-hidden className="shrink-0">
        <line x1="2" y1="7" x2={kind === "has" ? 30 : 34} y2="7" className={`dg-edge dg-edge-legend dg-edge-${cls}`} strokeDasharray={dashed ? "5 4" : undefined} />
        {kind === "inherit" || kind === "realize" ? (
          <path d="M33,2 L42,7 L33,12 z" className="dg-legend-hollow" />
        ) : kind === "has" ? (
          <path d="M30,7 L36,3 L42,7 L36,11 z" className="dg-legend-solid" />
        ) : (
          <path d="M34,3 L42,7 L34,11 z" className={`dg-legend-solid dg-legend-${cls}`} />
        )}
      </svg>
      {label}
    </span>
  );
}

export function Swatch({ tone, label }: { tone: Tone; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5" style={toneStyle(tone)}>
      <span className="dg-swatch inline-block h-3 w-3 rounded-[3px]" />
      {label}
    </span>
  );
}

/** Pill list used by the detail panels. */
export function Chips({ items, tone }: { items: string[]; tone?: Tone }) {
  if (!items.length) return <span className="text-faint">—</span>;
  return (
    <span className="inline-flex flex-wrap gap-1.5" dir="ltr">
      {items.map((i) => (
        <code key={i} className="dg-chip rounded-md px-1.5 py-0.5 font-mono text-[12px]" style={tone ? toneStyle(tone) : undefined}>
          {i}
        </code>
      ))}
    </span>
  );
}
