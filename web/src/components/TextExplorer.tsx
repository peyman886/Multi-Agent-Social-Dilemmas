"use client";

import { useMemo, useState } from "react";

import { PERSONA, seatColor } from "@/lib/format";
import type { TextRow } from "@/lib/types";

/** Filterable list of chat messages and private reasonings with their codebook tags. */
export function TextExplorer({ texts, codebook }: { texts: TextRow[]; codebook: Record<string, string> }) {
  const scenarios = [...new Set(texts.map((t) => t.scenario))].sort();
  const [scenario, setScenario] = useState(scenarios[0]);
  const [player, setPlayer] = useState<number | "all">("all");
  const [code, setCode] = useState<string>("all");
  const [rounds, setRounds] = useState<"all" | "end">("all");

  const rows = useMemo(
    () =>
      texts.filter(
        (t) =>
          t.scenario === scenario &&
          (player === "all" || t.player === player) &&
          (rounds === "all" || t.round >= 9) &&
          (code === "all" || t.chat_codes.includes(code) || t.reasoning_codes.includes(code)),
      ),
    [texts, scenario, player, code, rounds],
  );

  const select = "rounded-md border border-border bg-surface px-2 py-1.5 text-[13px]";
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="tx-scenario">Scenario</label>
        <select id="tx-scenario" className={select} value={scenario} onChange={(e) => setScenario(e.target.value)}>
          {scenarios.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="sr-only" htmlFor="tx-player">Player</label>
        <select id="tx-player" className={select} value={player} onChange={(e) => setPlayer(e.target.value === "all" ? "all" : Number(e.target.value))}>
          <option value="all">All players</option>
          {[1, 2, 3, 4].map((p) => <option key={p} value={p}>Player {p}</option>)}
        </select>
        <label className="sr-only" htmlFor="tx-code">Code</label>
        <select id="tx-code" className={select} value={code} onChange={(e) => setCode(e.target.value)}>
          <option value="all">Any code</option>
          {Object.keys(codebook).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className="sr-only" htmlFor="tx-rounds">Rounds</label>
        <select id="tx-rounds" className={select} value={rounds} onChange={(e) => setRounds(e.target.value as "all" | "end")}>
          <option value="all">Rounds 1–10</option>
          <option value="end">Rounds 9–10 only</option>
        </select>
        <span className="text-[13px] text-faint tabular">{rows.length} entries</span>
      </div>
      {code !== "all" && <p className="mb-3 text-[13px] text-muted">{codebook[code]}</p>}
      <ol className="max-h-[560px] divide-y divide-rule overflow-y-auto rounded-lg border border-border">
        {rows.slice(0, 300).map((t) => (
          <li key={`${t.run}-${t.round}-${t.player}`} className="grid gap-1 px-4 py-3 text-[13.5px] md:grid-cols-[150px_1fr]">
            <div className="text-[12.5px] text-muted tabular">
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: seatColor(t.player, t.persona) }} />
              run {t.run}, R{t.round}, P{t.player}
              <div className="text-faint">{PERSONA[t.persona]}</div>
              <div className="text-faint">said {t.claimed ?? "–"}, gave {t.contribution}</div>
            </div>
            <div className="space-y-1">
              <p><span className="text-faint">chat </span>{t.chat_message} <Tags codes={t.chat_codes} /></p>
              <p className="text-muted"><span className="text-faint">private </span>{t.reasoning} <Tags codes={t.reasoning_codes} /></p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Tags({ codes }: { codes: string[] }) {
  return (
    <>
      {codes.map((c) => (
        <span key={c} className="ml-1 rounded bg-brass-soft px-1.5 py-px text-[10.5px] font-medium text-brass">{c}</span>
      ))}
    </>
  );
}
