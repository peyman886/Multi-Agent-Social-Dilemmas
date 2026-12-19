"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/results/api", label: "Results: main model" },
  { href: "/results/api2", label: "Replication: third model" },
  { href: "/results/local", label: "Comparison: small local model" },
  { href: "/results/local-think", label: "Exploratory: thinking on" },
  { href: "/results/api-gpt", label: "Newer: GPT-5.4 mini" },
  { href: "/results/api-deepseek", label: "Newer: DeepSeek V4.1 Flash" },
  { href: "/results/api-gemini", label: "Newer: Gemini 3.5 Flash" },
  { href: "/results/api-qwen", label: "Newer: Qwen4 Max" },
  { href: "/replay", label: "Game replay" },
  { href: "/docs", label: "Documentation" },
];

export function Sidebar() {
  const path = usePathname();
  const isActive = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
  return (
    <aside className="shrink-0 md:sticky md:top-2 md:h-[calc(100dvh-16px)] md:w-60">
      <div className="flex h-full flex-col gap-6 px-3 py-4 md:py-7">
        <Link href="/" className="flex items-center gap-2.5">
          <PotMark />
          <span className="font-display text-[17px] font-bold leading-tight tracking-tight">
            Promises
            <br />
            and the Pot
          </span>
        </Link>
        <nav aria-label="Main" className="flex flex-row flex-wrap gap-1 md:flex-col">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-[14px] ${
                isActive(item.href) ? "bg-surface font-semibold text-ink shadow-[0_0_0_1px_var(--border)]" : "text-muted hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <p className="mt-auto hidden text-[12px] leading-relaxed text-faint md:block">
          Multi-Agent Systems, HW2
          <br />
          Peyman Naseri, 405922512
        </p>
      </div>
    </aside>
  );
}

/** Four coins dropping into one pot: the game in one glyph. */
function PotMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <circle cx="7" cy="6" r="3.2" fill="var(--seat-1)" />
      <circle cx="14" cy="4" r="3.2" fill="var(--seat-2)" />
      <circle cx="21" cy="6" r="3.2" fill="var(--seat-3)" />
      <circle cx="28" cy="4" r="3.2" fill="var(--seat-4)" />
      <path d="M4 14h26l-3 15a3 3 0 0 1-3 2.5H10A3 3 0 0 1 7 29z" fill="var(--brass)" />
    </svg>
  );
}
