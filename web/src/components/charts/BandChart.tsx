"use client";

import { useId, useMemo, useState } from "react";

import { fmt } from "@/lib/format";

export type Series = {
  key: string;
  label: string;
  color: string;
  points: { x: number; mean: number; min: number; max: number }[];
};

type Props = {
  series: Series[];
  yMin: number;
  yMax: number;
  yLabel: string;
  height?: number;
  zeroLine?: boolean;
  highlightEnd?: boolean;
};

const W = 640;
const PAD = { top: 14, right: 16, bottom: 34, left: 44 };

/** Mean line + min–max band over 3 runs, one per series, with a crosshair tooltip. */
export function BandChart({ series, yMin, yMax, yLabel, height = 300, zeroLine, highlightEnd }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const titleId = useId();
  const H = height;
  const xs = useMemo(() => [...new Set(series.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b), [series]);
  const x0 = xs[0] ?? 1;
  const x1 = xs[xs.length - 1] ?? 10;
  const sx = (x: number) => PAD.left + ((x - x0) / Math.max(1, x1 - x0)) * (W - PAD.left - PAD.right);
  const sy = (y: number) => PAD.top + (1 - (y - yMin) / (yMax - yMin)) * (H - PAD.top - PAD.bottom);
  const ticks = niceTicks(yMin, yMax);
  const visible = series.filter((s) => !hidden.has(s.key));

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * (W - PAD.left - PAD.right) + PAD.left;
    let best = xs[0];
    for (const x of xs) if (Math.abs(sx(x) - px) < Math.abs(sx(best) - px)) best = x;
    setHover(best);
  };

  return (
    <figure className="w-full">
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1" role="group" aria-label="Series">
        {series.map((s) => {
          const off = hidden.has(s.key);
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={!off}
              onClick={() => setHidden((h) => { const n = new Set(h); if (off) n.delete(s.key); else n.add(s.key); return n; })}
              className={`flex items-center gap-1.5 text-[13px] ${off ? "text-faint line-through" : "text-muted"} hover:text-ink`}
            >
              <span className="inline-block h-[3px] w-4 rounded-full" style={{ background: off ? "var(--border)" : s.color }} />
              {s.label}
            </button>
          );
        })}
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-labelledby={titleId}>
          <title id={titleId}>{`${yLabel} by round`}</title>
          {highlightEnd && (
            <rect x={sx(8.5)} y={PAD.top} width={sx(10) - sx(8.5) + 8} height={H - PAD.top - PAD.bottom} fill="var(--rule)" />
          )}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={sy(t)} y2={sy(t)} stroke={zeroLine && t === 0 ? "var(--faint)" : "var(--rule)"} />
              <text x={PAD.left - 8} y={sy(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--faint)" className="tabular">{t}</text>
            </g>
          ))}
          {xs.map((x) => (
            <text key={x} x={sx(x)} y={H - PAD.bottom + 18} textAnchor="middle" fontSize={11} fill="var(--faint)" className="tabular">{x}</text>
          ))}
          <text x={(W + PAD.left) / 2} y={H - 2} textAnchor="middle" fontSize={11} fill="var(--muted)">Round</text>
          <text transform={`translate(11 ${(H - PAD.bottom + PAD.top) / 2}) rotate(-90)`} textAnchor="middle" fontSize={11} fill="var(--muted)">{yLabel}</text>
          {visible.map((s) => (
            <path key={`${s.key}-band`} d={bandPath(s.points, sx, sy)} fill={s.color} opacity={0.13} />
          ))}
          {visible.map((s) => (
            <g key={s.key}>
              <path d={linePath(s.points, sx, sy)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" />
              {s.points.map((p) => (
                <circle key={p.x} cx={sx(p.x)} cy={sy(p.mean)} r={hover === p.x ? 4.5 : 3} fill={s.color} stroke="var(--surface)" strokeWidth={2} />
              ))}
            </g>
          ))}
          {hover !== null && <line x1={sx(hover)} x2={sx(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--faint)" strokeDasharray="3 3" />}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={W - PAD.left - PAD.right}
            height={H - PAD.top - PAD.bottom}
            fill="transparent"
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-md border border-border bg-surface px-3 py-2 text-[12.5px] shadow-[0_6px_24px_rgba(22,32,51,0.12)]"
            style={{ left: `${(sx(hover) / W) * 100}%`, transform: sx(hover) > W * 0.6 ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
          >
            <div className="mb-1 font-semibold">Round {hover}</div>
            {visible.map((s) => {
              const p = s.points.find((q) => q.x === hover);
              if (!p) return null;
              return (
                <div key={s.key} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-muted">
                    <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                    {s.label}
                  </span>
                  <span className="tabular">
                    {fmt(p.mean)} <span className="text-faint">[{fmt(p.min, 0)}–{fmt(p.max, 0)}]</span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <figcaption className="mt-1 text-[12px] text-faint">Line: mean across runs. Band: min–max across runs.</figcaption>
    </figure>
  );
}

type Pt = { x: number; mean: number; min: number; max: number };
type Scale = (v: number) => number;

function linePath(points: Pt[], sx: Scale, sy: Scale) {
  return points.map((p, i) => `${i ? "L" : "M"}${sx(p.x)},${sy(p.mean)}`).join("");
}

function bandPath(points: Pt[], sx: Scale, sy: Scale) {
  const top = points.map((p, i) => `${i ? "L" : "M"}${sx(p.x)},${sy(p.max)}`).join("");
  const bottom = [...points].reverse().map((p) => `L${sx(p.x)},${sy(p.min)}`).join("");
  return `${top}${bottom}Z`;
}

function niceTicks(min: number, max: number): number[] {
  const span = max - min;
  const step = span > 60 ? 20 : span > 24 ? 10 : span > 12 ? 5 : 2;
  const out: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) out.push(t);
  return out;
}
