"use client";

import { useState } from "react";

import { PERSONA, SCENARIO, seatColor } from "@/lib/format";

export type LedgerGame = {
  id: string; // "S1_run1"
  scenario: string;
  run: number;
  players: { player: number; persona: string }[];
  cells: { round: number; said: (number | null)[]; gave: number[]; chat: string[] }[];
};

/** One game as a ledger: rows are players, columns are rounds, each cell shows said vs gave. */
export function Ledger({ games }: { games: LedgerGame[] }) {
  const [active, setActive] = useState(games[0]?.id);
  const [focus, setFocus] = useState<{ round: number; player: number } | null>(null);
  const game = games.find((g) => g.id === active) ?? games[0];
  if (!game) return null;
  const focused = focus ? game.cells[focus.round - 1] : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Game">
        {games.map((g) => (
          <button
            key={g.id}
            role="tab"
            aria-selected={g.id === game.id}
            onClick={() => { setActive(g.id); setFocus(null); }}
            className={`rounded-full border px-3 py-1 text-[13px] ${
              g.id === game.id ? "border-ink bg-ink text-surface" : "border-border text-muted hover:border-faint hover:text-ink"
            }`}
          >
            {g.scenario} {SCENARIO[g.scenario]}, run {g.run}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-separate border-spacing-[3px] tabular">
          <thead>
            <tr>
              <th className="w-40" />
              {game.cells.map((c) => (
                <th key={c.round} className="text-[11px] font-medium text-faint">R{c.round}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {game.players.map((p, i) => (
              <tr key={p.player}>
                <th scope="row" className="pr-2 text-left text-[13px] font-medium">
                  <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: seatColor(p.player, p.persona) }} />
                  P{p.player} <span className="text-muted">{PERSONA[p.persona]}</span>
                </th>
                {game.cells.map((c) => {
                  const said = c.said[i];
                  const gave = c.gave[i];
                  const broke = said !== null && gave < said;
                  const isFocus = focus?.round === c.round && focus.player === p.player;
                  return (
                    <td key={c.round} className="p-0">
                      <button
                        type="button"
                        onClick={() => setFocus(isFocus ? null : { round: c.round, player: p.player })}
                        aria-label={`Round ${c.round}, P${p.player}: said ${said ?? "nothing"}, gave ${gave}`}
                        className={`relative flex h-12 w-full flex-col items-center justify-center rounded-md border text-[12px] leading-tight ${
                          isFocus ? "border-ink" : "border-transparent"
                        }`}
                        style={{ background: `color-mix(in oklab, var(--brass) ${Math.round((gave / 20) * 55)}%, var(--raised))` }}
                      >
                        <span className={`text-[15px] font-semibold ${gave / 20 > 0.6 ? "text-white" : ""}`}>{gave}</span>
                        <span className={`text-[10.5px] ${gave / 20 > 0.6 ? "text-white/80" : "text-muted"}`}>said {said ?? "–"}</span>
                        {broke && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-bad ring-2 ring-surface" title="gave less than promised" />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr>
              <th scope="row" className="pr-2 text-left text-[12px] font-medium text-muted">Pot (of 80)</th>
              {game.cells.map((c) => (
                <td key={c.round} className="text-center text-[12px] text-muted">{c.gave.reduce((a, b) => a + b, 0)}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-3 min-h-14 rounded-md bg-raised px-4 py-3 text-[13.5px]">
        {focused && focus ? (
          <p>
            <span className="font-semibold">Round {focus.round}, P{focus.player}</span> in the public chat:{" "}
            <q className="text-muted">{focused.chat[focus.player - 1]}</q>
          </p>
        ) : (
          <p className="text-muted">
            Cell shade = coins actually given. A red dot marks a broken promise (gave less than said). Select a cell to read
            that player&apos;s public message.
          </p>
        )}
      </div>
    </div>
  );
}
