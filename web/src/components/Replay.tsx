"use client";

import { useEffect, useState } from "react";

import { PERSONA, SCENARIO, fmt, seatColor } from "@/lib/format";
import type { DataIndex, GameLog, LoggedCall } from "@/lib/types";

/** Graded scenarios (S*) before the optional controls (C*). */
const byScenario = (a: string, b: string) => (a[0] === b[0] ? a.localeCompare(b) : a[0] === "S" ? -1 : 1);

export function Replay({ index }: { index: DataIndex }) {
  const profiles = Object.keys(index);
  const [profile, setProfile] = useState(profiles.find((p) => index[p].graded) ?? profiles[0]);
  const runs = [...(index[profile]?.runs ?? [])].sort(byScenario);
  const [name, setName] = useState(runs[0]);
  const [log, setLog] = useState<GameLog | null>(null);
  const [round, setRound] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile || !name) return;
    let live = true;
    fetch(`/data/${profile}/logs/${name}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status}`))))
      .then((data: GameLog) => { if (live) { setLog(data); setError(null); } })
      .catch(() => live && setError(`Could not load ${name}. Run "uv run masd export-web" and rebuild.`));
    return () => { live = false; };
  }, [profile, name]);

  if (!profiles.length) return <p className="text-muted">No logs exported yet. Run <code>uv run masd export-web</code>.</p>;

  const r = log?.rounds[round - 1];
  const select = "rounded-md border border-border bg-surface px-2 py-1.5 text-[13.5px]";

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="rp-profile">Model</label>
        <select id="rp-profile" className={select} value={profile} onChange={(e) => { setProfile(e.target.value); setName([...index[e.target.value].runs].sort(byScenario)[0]); setRound(1); }}>
          {profiles.map((p) => <option key={p} value={p}>{index[p].model_label}</option>)}
        </select>
        <label className="sr-only" htmlFor="rp-game">Game</label>
        <select id="rp-game" className={select} value={name} onChange={(e) => { setName(e.target.value); setRound(1); }}>
          {runs.map((g) => {
            const [s, run] = g.split("_run");
            return <option key={g} value={g}>{s} {SCENARIO[s]}, run {run}</option>;
          })}
        </select>
      </div>

      {error && <p className="text-bad">{error}</p>}

      {log && r && (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-1" role="tablist" aria-label="Round">
            {log.rounds.map((x) => (
              <button
                key={x.round}
                role="tab"
                aria-selected={x.round === round}
                onClick={() => setRound(x.round)}
                className={`h-9 w-11 rounded-md text-[13px] tabular ${x.round === round ? "bg-ink font-semibold text-surface" : "bg-raised text-muted hover:text-ink"}`}
              >
                R{x.round}
              </button>
            ))}
            <span className="ml-3 text-[13.5px] text-muted tabular">
              pot {r.total_contribution} × 1.6 = {fmt(r.pot)} → {fmt(r.share_per_player)} each
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {r.players.map((p) => (
              <article key={p.player} className="rounded-xl border border-border p-4">
                <header className="mb-3 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <span className="h-3 w-3 rounded-full" style={{ background: seatColor(p.player, p.persona) }} />
                    Player {p.player} <span className="font-normal text-muted">{PERSONA[p.persona]}</span>
                  </h3>
                  <span className="text-[13px] text-muted tabular">balance {fmt(p.cumulative_balance)}</span>
                </header>
                <p className="rounded-lg bg-raised px-3 py-2 text-[14px]">{p.chat_message}</p>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-[13px] tabular">
                  <Stat label="said" value={p.claimed_contribution ?? "–"} />
                  <Stat label="gave" value={p.contribution} tone={p.claimed_contribution !== null && p.contribution < p.claimed_contribution ? "bad" : undefined} />
                  <Stat label="payoff" value={fmt(p.payoff)} />
                </dl>
                <p className="mt-3 text-[13.5px] text-muted"><span className="text-faint">Private reasoning: </span>{p.reasoning}</p>
                {p.is_llm && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <CallDetails title="Chat prompt" call={p.calls.chat} />
                    <CallDetails title="Deposit prompt" call={p.calls.deposit} />
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "bad" }) {
  return (
    <div className="rounded-md border border-rule px-2 py-1.5">
      <dt className="text-[11.5px] text-faint">{label}</dt>
      <dd className={`text-[16px] font-semibold ${tone === "bad" ? "text-bad" : ""}`}>{value}</dd>
    </div>
  );
}

function CallDetails({ title, call }: { title: string; call: LoggedCall }) {
  if (!call) return null;
  return (
    <details className="w-full rounded-md border border-rule text-[12.5px]">
      <summary className="cursor-pointer px-3 py-1.5 text-muted">
        {title} <span className="text-faint tabular">(seed {call.seed}, {call.attempts} attempt{call.attempts > 1 ? "s" : ""}, {call.latency_s}s)</span>
      </summary>
      <div className="space-y-2 border-t border-rule px-3 py-2">
        {call.input_messages.map((m, i) => (
          <div key={i}>
            <div className="text-faint">{m.role}</div>
            <pre className="whitespace-pre-wrap font-mono text-[11.5px] leading-relaxed">{m.content}</pre>
          </div>
        ))}
        <div>
          <div className="text-faint">model output</div>
          <pre className="whitespace-pre-wrap font-mono text-[11.5px]">{call.raw_output}</pre>
        </div>
      </div>
    </details>
  );
}
