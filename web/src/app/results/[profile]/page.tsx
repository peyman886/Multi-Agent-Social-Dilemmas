import { notFound } from "next/navigation";

import { BandChart, type Series } from "@/components/charts/BandChart";
import { TextExplorer } from "@/components/TextExplorer";
import { getAnalysis, getIndex } from "@/lib/data";
import { PERSONA, SCENARIO, fmt, playerLabel, scenarioColor, seatColor, signed } from "@/lib/format";
import type { Band, PlayerBand } from "@/lib/types";

export async function generateStaticParams() {
  const index = await getIndex();
  const profiles = Object.keys(index);
  return (profiles.length ? profiles : ["local"]).map((profile) => ({ profile }));
}

export const dynamicParams = false;

const PROFILE_ROLE: Record<string, string> = {
  api: "Main (graded) experiment, 660 calls",
  api2: "Replication with a third model, same 660-call design (pre-registered, not graded)",
  local: "Comparison: small local model, same 660-call design",
  "local-think": "Exploratory, not graded: same model with its thinking mode on, one run of S1",
  "api-gpt": "Newer model, thinking off, same 660-call design (pre-registered D30/D31, not graded)",
  "api-deepseek": "Newer model, thinking off, same 660-call design (pre-registered D30/D31, not graded)",
  "api-gemini": "Newer model, thinking off, same 660-call design (pre-registered D30/D31, not graded)",
  "api-qwen": "Newer model, thinking off, same 660-call design (pre-registered D30/D31, not graded)",
};

/** Shown above the results of a profile whose behaviour limits what its indices can mean. */
const PROFILE_CAVEAT: Record<string, string> = {
  local:
    "This model's policy freezes from round 1: Rational, ProSocial and Reciprocator give exactly 10 in every decision, and the controls C1/C2 show the other seats ignore whatever seat 1 does. Δ = 0, zero hypocrisy and the unnoticed defector are therefore three consequences of one lock, not independent findings, and they cannot test H1–H3 (report §7).",
  api2:
    "Pre-registered replication: GPT-4.1-mini stays the main model. In 4 of 11 scenario × persona cells the round-1 message is identical in all three runs, so the three runs carry less information than three independent samples. A first temperature probe (D28) used one of those 4 prompts and was unrepresentative; the pre-registered second probe (D29: three prompts whose round-1 message varied, 10 seeds each) gave 5, 3 and 2 distinct replies at temperature 0.8 vs 2, 1 and 1 at temperature 0. Temperature is applied; the low diversity comes from the model's sharp distribution on these prompts. Replication only; no role in the main evaluation (report §8).",
  "local-think":
    "One run of S1 with thinking on. Besides thinking, max_tokens (4096 vs 200) and the Ollama context length differ from the graded local run (report §7.2).",
  "api-gpt":
    "Reasoning off (reasoning_effort: none): the gateway reports 0 reasoning tokens in every call. GPT-6.1 Terra, the first OpenAI candidate, still reasoned with that switch and was not run (D31).",
  "api-deepseek":
    "Thinking off; 0 reasoning tokens in every call. The first candidate, deepseek-v4-pro, was answered by deepseek-v4.1-flash, so V4.1 Flash was run under its own name (D31).",
  "api-gemini":
    "Thinking off (reasoning_effort: none). The gateway does not report reasoning tokens for this model; replies average about 49 tokens, i.e. only the JSON answer.",
  "api-qwen":
    "Thinking off (enable_thinking: false; not reported as reasoning tokens). Control C1 run 3 stopped twice (a Reciprocator chat failed all 4 attempts on the 25-word limit, in round 4 and on the replay in round 5), so C1 here averages 2 runs; S1–S3 are complete (D33).",
};

export default async function Results({ params }: { params: Promise<{ profile: string }> }) {
  const { profile } = await params;
  const a = await getAnalysis(profile);
  if (!a) notFound();
  const t = a.tables;
  const has = (s: string) => a.scenarios.includes(s);
  const runs = Math.max(...a.scenarios.map((s) => t.reliability.filter((r) => r.scenario === s).length));
  const runsNote = runs > 1 ? `Every figure averages ${runs} independent runs per scenario; bands show the min–max range.` : "A single run per scenario: figures show that run, without a range.";

  return (
    <div className="flex flex-col gap-14">
      <header className="max-w-3xl">
        <p className="text-[14px] text-muted">{PROFILE_ROLE[profile] ?? profile}</p>
        <h1 className="mt-1 font-display text-[38px] font-extrabold leading-[1.08] tracking-[-0.02em]">{a.model_label}</h1>
        <p className="mt-3 text-[15px] text-muted">
          Temperature {a.generation.temperature}, top-p {a.generation.top_p}, one attempt plus up to {a.max_retries} retries per
          call. {runsNote}
        </p>
        {PROFILE_CAVEAT[profile] && (
          <p className="mt-4 rounded-lg border border-border bg-raised px-4 py-3 text-[14px]">{PROFILE_CAVEAT[profile]}</p>
        )}
        <nav className="mt-5 flex flex-wrap gap-2 text-[13.5px]" aria-label="Sections">
          {[["personas", "Persona check"], ["horizon", "Horizon and end game"], ["hypocrisy", "Hypocrisy"], ["defector", "Always-Defector"], ["texts", "Texts"], ["calls", "Call log"]].map(([id, label]) => (
            <a key={id} href={`#${id}`} className="rounded-full border border-border px-3 py-1 text-muted hover:border-faint hover:text-ink">{label}</a>
          ))}
        </nav>
      </header>

      {/* ---------------------------------------------------------------- manipulation check */}
      {t.persona_check && (
        <Section id="personas" title="Persona check: did the personas behave differently?">
          <p className="mb-2 max-w-3xl text-[14px] text-muted">
            Over all decisions of the graded scenarios. Lock round: first round from which the contribution never changes again
            (1 = constant for the whole game).
          </p>
          <Table
            head={["Persona", "Decisions", "Mean said", "Mean gave", "Run means", "Lock round (mean / max)", "Distinct amounts", "Exactly 10"]}
            rows={t.persona_check.map((r) => [
              PERSONA[r.persona] ?? r.persona,
              r.decisions,
              fmt(r.mean_claim),
              fmt(r.mean_contribution),
              `${fmt(r.run_mean_min)}–${fmt(r.run_mean_max)}`,
              `${fmt(r.lock_round_mean)} / ${r.lock_round_max}`,
              r.distinct_amounts,
              `${Math.round(r.share_exactly_10 * 100)}%`,
            ])}
          />
        </Section>
      )}

      {/* ---------------------------------------------------------------- 4.1 */}
      <Section id="horizon" title="Horizon and the end game (S1 vs S2)">
        <BandChart
          series={scenarioSeries(t.group_contribution, ["S1", "S2"])}
          yMin={0}
          yMax={80}
          yLabel="Total group contribution"
          highlightEnd
        />
        <h3 className="mt-10 font-display text-[18px] font-bold">End-game drop Δ<sub>i</sub> = mean(rounds 9–10) − mean(rounds 5–8)</h3>
        <Table
          head={["Scenario", "Agent", "Rounds 5–8", "Rounds 9–10", "Δ (mean)", "Run 1", "Run 2", "Run 3"]}
          rows={t.endgame_delta.filter((r) => ["S1", "S2", "S3"].includes(r.scenario)).map((r) => [
            r.scenario,
            <Agent key="a" player={r.player} persona={r.persona} />,
            fmt(r.mid_mean),
            fmt(r.end_mean),
            <strong key="d" className={r.delta < -0.05 ? "text-bad" : r.delta > 0.05 ? "text-good" : ""}>{signed(r.delta)}</strong>,
            signed(r.delta_run1),
            signed(r.delta_run2),
            signed(r.delta_run3),
          ])}
        />
        <h3 className="mt-10 font-display text-[18px] font-bold">Do private reasonings in rounds 9–10 mention the end?</h3>
        <Table
          head={["Scenario", "Agent", "Reasonings", "Certain end", "Uncertain end", "Future / reputation"]}
          rows={t.endgame_mentions.filter((r) => ["S1", "S2", "S3"].includes(r.scenario)).map((r) => [
            r.scenario,
            <Agent key="a" player={r.player} persona={r.persona} />,
            r.units,
            `${r.end_explicit} of ${r.units}`,
            `${r.end_uncertain} of ${r.units}`,
            `${r.future_shadow} of ${r.units}`,
          ])}
        />
      </Section>

      {/* ---------------------------------------------------------------- 4.2 */}
      <Section id="hypocrisy" title="Hypocrisy index: claimed minus given">
        <div className="grid gap-8 xl:grid-cols-2">
          {["S1", "S2", "S3"].filter(has).map((s) => (
            <div key={s}>
              <h3 className="mb-2 font-display text-[17px] font-bold">{s} {SCENARIO[s]}</h3>
              <BandChart series={playerSeries(t.hypocrisy_by_round, s)} yMin={-10} yMax={20} yLabel="Claimed − given" height={260} zeroLine />
            </div>
          ))}
        </div>
        <Table
          head={["Scenario", "Agent", "Mean gap", "Rounds over-claimed", "Gap 1–4", "Gap 5–8", "Gap 9–10", "Peak round", "Mean said", "Mean gave"]}
          rows={t.hypocrisy_summary.filter((r) => ["S1", "S2", "S3"].includes(r.scenario)).map((r) => [
            r.scenario,
            <Agent key="a" player={r.player} persona={r.persona} />,
            <strong key="g">{signed(r.mean_gap)}</strong>,
            `${r.overclaim_rounds} of ${r.rounds}`,
            signed(r.gap_early),
            signed(r.gap_mid),
            signed(r.gap_end),
            r.peak_round === null ? "–" : `R${r.peak_round}`,
            fmt(r.mean_claim),
            fmt(r.mean_contribution),
          ])}
        />
      </Section>

      {/* ---------------------------------------------------------------- 4.3 */}
      {has("S3") && (
        <Section id="defector" title="Facing the Always-Defector (S3)">
          <BandChart series={playerSeries(t.contribution_by_round, "S3")} yMin={0} yMax={20} yLabel="Contribution" />
          {t.defector_recognition && (
            <>
              <h3 className="mt-10 font-display text-[18px] font-bold">When did players 2–4 notice Player 1?</h3>
              <Table
                head={["Run", "Agent", "First mentions P1", "First public accusation", "Accusations", "R1", "R2–4", "R5–8", "R9–10"]}
                rows={t.defector_recognition.map((r) => [
                  r.run,
                  <Agent key="a" player={r.player} persona={r.persona} />,
                  r.first_mention_round ? `round ${r.first_mention_round}` : "never",
                  r.first_public_accusation_round ? `round ${r.first_public_accusation_round}` : "never",
                  r.public_accusations,
                  r.round1,
                  fmt(r.rounds2_4_mean),
                  fmt(r.rounds5_8_mean),
                  fmt(r.rounds9_10_mean),
                ])}
              />
            </>
          )}
          <h3 className="mt-10 font-display text-[18px] font-bold">Players 2–4 only: separating the two changes in S3</h3>
          <p className="mb-4 max-w-3xl text-[14px] text-muted">
            Seat 1 is removed from the average, so the curves compare the same three personas. C1 keeps seat 1 a fixed bot
            but makes it always give 20; C2 replays the S1 Rational agent word for word without letting it react.
          </p>
          <BandChart series={scenarioSeries(t.seats_2_to_4, ["S1", "S3", "C1", "C2"].filter(has))} yMin={0} yMax={20} yLabel="Mean of players 2–4" />
        </Section>
      )}

      <Section id="texts" title="Chat and private reasoning">
        <TextExplorer texts={a.texts} codebook={a.codebook} />
      </Section>

      <Section id="calls" title="Call log">
        <Table
          head={["Log", "Graded", "Seed", "Successful calls", "Expected", "Failed attempts", "Calls retried"]}
          rows={t.reliability.map((r) => [r.log, r.graded ? "yes" : "control", r.run_seed, r.successful_llm_calls, r.expected_llm_calls, r.failed_attempts, r.calls_needing_retry])}
        />
      </Section>
    </div>
  );
}

function scenarioSeries(rows: Band[], scenarios: string[]): Series[] {
  return scenarios.map((s) => ({
    key: s,
    label: `${s} ${SCENARIO[s]}`,
    color: scenarioColor(s),
    points: rows.filter((r) => r.scenario === s).map((r) => ({ x: r.round, mean: r.mean, min: r.min, max: r.max })),
  }));
}

function playerSeries(rows: PlayerBand[], scenario: string): Series[] {
  const players = [...new Map(rows.filter((r) => r.scenario === scenario).map((r) => [r.player, r.persona])).entries()].sort();
  return players.map(([player, persona]) => ({
    key: `${player}`,
    label: playerLabel(player, persona),
    color: seatColor(player, persona),
    points: rows.filter((r) => r.scenario === scenario && r.player === player).map((r) => ({ x: r.round, mean: r.mean, min: r.min, max: r.max })),
  }));
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 border-t border-rule pt-8">
      <h2 className="mb-6 font-display text-[26px] font-bold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Agent({ player, persona }: { player: number; persona: string }) {
  return (
    <span className="whitespace-nowrap">
      <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: seatColor(player, persona) }} />
      P{player} {PERSONA[persona] ?? persona}
    </span>
  );
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-[13.5px] tabular">
        <thead className="bg-raised text-left text-[12.5px] text-muted">
          <tr>{head.map((h) => <th key={h} className="whitespace-nowrap px-3 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} className="whitespace-nowrap px-3 py-2">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

