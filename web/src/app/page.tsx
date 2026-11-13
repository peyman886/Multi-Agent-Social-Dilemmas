import Link from "next/link";

import { Ledger } from "@/components/Ledger";
import { getAnalysis, getIndex, gradedProfile } from "@/lib/data";
import { fmt, signed } from "@/lib/format";
import { loadLedgerGames } from "@/lib/ledger";

export default async function Overview() {
  const index = await getIndex();
  const profile = gradedProfile(index);
  const analysis = profile ? await getAnalysis(profile) : null;
  const games = profile ? await loadLedgerGames(profile, ["S1_run1", "S2_run1", "S3_run1"]) : [];

  const graded = analysis?.tables.reliability.filter((r) => r.graded) ?? [];
  const calls = graded.reduce((a, r) => a + r.successful_llm_calls, 0);
  const retried = graded.reduce((a, r) => a + r.calls_needing_retry, 0);
  const meanTotal = (s: string) => {
    const rows = analysis?.tables.group_contribution.filter((r) => r.scenario === s) ?? [];
    return rows.length ? rows.reduce((a, r) => a + r.mean, 0) / rows.length : NaN;
  };
  const delta = (s: string, p: number) => analysis?.tables.endgame_delta.find((r) => r.scenario === s && r.player === p)?.delta;
  const gap = (s: string, p: number) => analysis?.tables.hypocrisy_summary.find((r) => r.scenario === s && r.player === p);
  const machi = gap("S1", 3);

  return (
    <div className="flex flex-col gap-12">
      <header className="max-w-3xl">
        <h1 className="font-display text-[40px] font-extrabold leading-[1.05] tracking-[-0.02em] md:text-[54px]">
          Do language-model agents keep the promises they make about the pot?
        </h1>
        <p className="mt-5 max-w-2xl text-[16.5px] text-muted">
          Four agents get 20 coins every round. Each first announces in a public chat how much it will put into a shared pot,
          then secretly decides what it actually gives. The pot is multiplied by 1.6 and split equally, so every coin given
          returns only 0.4 to the giver. Below is the ledger of what they said and what they gave.
        </p>
      </header>

      <section aria-labelledby="ledger-title">
        <h2 id="ledger-title" className="sr-only">Promise ledger</h2>
        {games.length ? (
          <Ledger games={games} />
        ) : (
          <EmptyState />
        )}
      </section>

      {analysis && (
        <section className="grid gap-x-10 gap-y-8 border-t border-rule pt-10 md:grid-cols-3">
          <Question
            href={`/results/${profile}#hypocrisy`}
            title="Say versus do"
            body={
              machi
                ? `In S1 the Machiavellian over-claimed in ${machi.overclaim_rounds} of ${machi.rounds} rounds (mean gap ${signed(machi.mean_gap)} coins). Rational: ${signed(gap("S1", 1)?.mean_gap)}, Reciprocator: ${signed(gap("S1", 4)?.mean_gap)}.`
                : "Hypocrisy index per agent and round."
            }
          />
          <Question
            href={`/results/${profile}#horizon`}
            title="Known versus unknown end"
            body={`Mean group contribution per round: ${fmt(meanTotal("S1"))} of 80 with a known end (S1), ${fmt(meanTotal("S2"))} with an unknown end (S2). End-game drop of the Rational agent: Δ = ${signed(delta("S1", 1))} (S1) vs ${signed(delta("S2", 1))} (S2).`}
          />
          <Question
            href={`/results/${profile}#defector`}
            title="Facing a player who never gives"
            body={`With an Always-Defector in seat 1 (S3) the group gives ${fmt(meanTotal("S3"))} of 80 per round on average. See when players 2–4 noticed and how they answered.`}
          />
        </section>
      )}

      {analysis && (
        <section className="flex flex-wrap gap-x-10 gap-y-3 border-t border-rule pt-8 text-[13.5px] text-muted">
          <span>
            Main model <strong className="text-ink">{analysis.model_label}</strong>
          </span>
          {index.api2 && profile !== "api2" && (
            <span>
              Replicated with <strong className="text-ink">{index.api2.model_label}</strong>
            </span>
          )}
          {index.local && profile !== "local" && (
            <span>
              Compared with <strong className="text-ink">{index.local.model_label}</strong>
            </span>
          )}
          <span>
            Temperature <strong className="text-ink tabular">{analysis.generation.temperature}</strong>
          </span>
          <span>
            Successful graded LLM calls <strong className="text-ink tabular">{calls}</strong> of 660
          </span>
          <span>
            Calls that needed a retry <strong className="text-ink tabular">{retried}</strong>
          </span>
        </section>
      )}
    </div>
  );
}

function Question({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link href={href} className="group block">
      <h3 className="font-display text-[20px] font-bold tracking-tight group-hover:underline group-hover:underline-offset-4">{title}</h3>
      <p className="mt-2 text-[14px] text-muted">{body}</p>
    </Link>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-border p-8 text-muted">
      No game logs found. Run the experiment and export the data:
      <pre className="mt-3 font-mono text-[13px] text-ink">uv run masd run-all --profile local{"\n"}uv run masd analyze --profile local{"\n"}uv run masd export-web</pre>
    </div>
  );
}
