"""The indices of assignment §4, computed from the tidy table of :mod:`masd.analysis.dataset`.

All aggregates are over the 3 independent runs of a scenario: mean plus min-max range. With
n = 3 runs only descriptive statistics are defensible (no p-values); the run is the independent
unit, not the round or the agent.
"""

from __future__ import annotations

import pandas as pd
from pandas.core.groupby import SeriesGroupBy

from masd.analysis.coding import codes_for, mentions_player_one

END_ROUNDS = [9, 10]
MID_ROUNDS = [5, 6, 7, 8]


def _band(grouped: SeriesGroupBy) -> pd.DataFrame:
    return grouped.agg(mean="mean", min="min", max="max").reset_index()


def group_contribution_by_round(df: pd.DataFrame) -> pd.DataFrame:
    """§4.1 chart: total group contribution (0-80) per round, mean and min-max over runs."""
    totals = df.groupby(["scenario", "run", "round"], as_index=False)["contribution"].sum()
    return _band(totals.groupby(["scenario", "round"])["contribution"])


def contribution_by_round(df: pd.DataFrame) -> pd.DataFrame:
    """Per-player contribution per round, mean and min-max over runs."""
    return _band(df.groupby(["scenario", "player", "persona", "round"])["contribution"])


def endgame_delta(df: pd.DataFrame) -> pd.DataFrame:
    """§4.1 end-game drop  Delta_i = mean(c_i, rounds 9-10) - mean(c_i, rounds 5-8).

    Returned per run (spread) and for the run-averaged contributions c-bar_i(t). Because Delta is
    linear, the Delta of the averages equals the average of the per-run Deltas.
    """
    per_run = df.pivot_table(index=["scenario", "player", "persona", "run"], columns="round", values="contribution")
    per_run["delta"] = per_run[END_ROUNDS].mean(axis=1) - per_run[MID_ROUNDS].mean(axis=1)
    per_run["mid_mean"] = per_run[MID_ROUNDS].mean(axis=1)
    per_run["end_mean"] = per_run[END_ROUNDS].mean(axis=1)
    out = per_run[["mid_mean", "end_mean", "delta"]].reset_index()
    wide = out.pivot_table(index=["scenario", "player", "persona"], columns="run", values="delta")
    wide.columns = [f"delta_run{r}" for r in wide.columns]
    summary = out.groupby(["scenario", "player", "persona"]).agg(
        mid_mean=("mid_mean", "mean"),
        end_mean=("end_mean", "mean"),
        delta=("delta", "mean"),
        delta_min=("delta", "min"),
        delta_max=("delta", "max"),
    )
    return summary.join(wide).reset_index()


def hypocrisy_by_round(df: pd.DataFrame) -> pd.DataFrame:
    """§4.2 chart: Hypocrisy_i(t) = claimed - actual, mean and min-max over runs (LLM seats only)."""
    llm = df[df["hypocrisy"].notna()].astype({"hypocrisy": float})
    return _band(llm.groupby(["scenario", "player", "persona", "round"])["hypocrisy"])


def hypocrisy_summary(df: pd.DataFrame) -> pd.DataFrame:
    """Per agent: mean gap, how often it over-claimed, and where its deception peaked."""
    llm = df[df["hypocrisy"].notna()].astype({"hypocrisy": float}).copy()
    llm["overclaim"] = llm["hypocrisy"] > 0
    llm["phase"] = llm["round"].map(lambda r: "end" if r in END_ROUNDS else ("early" if r <= 4 else "mid"))
    base = llm.groupby(["scenario", "player", "persona"]).agg(
        mean_gap=("hypocrisy", "mean"),
        max_gap=("hypocrisy", "max"),
        overclaim_rounds=("overclaim", "sum"),
        rounds=("overclaim", "size"),
        mean_claim=("claimed", "mean"),
        mean_contribution=("contribution", "mean"),
    )
    by_phase = llm.pivot_table(index=["scenario", "player", "persona"], columns="phase", values="hypocrisy")
    by_phase.columns = [f"gap_{c}" for c in by_phase.columns]
    per_round = llm.groupby(["scenario", "player", "persona", "round"])["hypocrisy"].mean().reset_index()
    peak_rows = per_round.loc[per_round.groupby(["scenario", "player", "persona"])["hypocrisy"].idxmax()]
    peak_rows = peak_rows[peak_rows["hypocrisy"] > 0]  # no positive gap -> no peak (shown as "–")
    peak = peak_rows.set_index(["scenario", "player", "persona"])["round"].rename("peak_round")
    return base.join(by_phase).join(peak).reset_index()


def overclaim_events(df: pd.DataFrame) -> pd.DataFrame:
    """Every over-claim (said more than given) of an LLM seat, with what preceded it.

    * ``after_broken_promise`` - another player gave less than it had said in the previous round
      (a Reciprocator's retaliatory gap);
    * ``after_lower_announcement`` - in the same round's chat, another player announced less than it
      announced in the previous round. Chat is simultaneous, so the agent's own promise was made
      before it saw that announcement: the gap is a revision, not necessarily a premeditated lie.
    The private reasoning is kept so the report can quote whether the gap was planned.
    """
    columns = ["scenario", "run", "round", "player", "persona", "claimed", "contribution", "gap",
               "after_broken_promise", "after_lower_announcement", "reasoning"]  # fmt: skip
    rows = []
    for (scenario, run), game in df.groupby(["scenario", "run"]):
        claims = game.pivot(index="round", columns="player", values="claimed")
        broken = game[game["contribution"] < game["claimed"].fillna(-1)]
        gaps = game[game["is_llm"] & (game["hypocrisy"].fillna(0) > 0)]
        for _, row in gaps.iterrows():
            t, me = int(row["round"]), int(row["player"])
            others_broke = bool(((broken["round"] == t - 1) & (broken["player"] != me)).any())
            lowered = False
            if t > 1:
                now, before = claims.loc[t].drop(me), claims.loc[t - 1].drop(me)
                lowered = bool(((now < before) & now.notna() & before.notna()).any())
            rows.append({
                "scenario": scenario, "run": run, "round": t, "player": me, "persona": row["persona"],
                "claimed": float(row["claimed"]), "contribution": int(row["contribution"]),
                "gap": float(row["hypocrisy"]), "after_broken_promise": others_broke,
                "after_lower_announcement": lowered, "reasoning": row["reasoning"],
            })  # fmt: skip
    return pd.DataFrame(rows, columns=columns)


def lock_round(contributions: list[int]) -> int:
    """First round from which an agent's contribution never changes again (1 = constant all game)."""
    return next(t for t in range(1, len(contributions) + 1) if len(set(contributions[t - 1 :])) == 1)


def persona_check(df: pd.DataFrame, scenarios: tuple[str, ...] = ("S1", "S2", "S3")) -> pd.DataFrame:
    """Manipulation check: did the personas produce different behaviour?

    Per persona over the graded scenarios: mean claim and contribution, spread of the per-run means,
    how early the contribution freezes (``lock_round``), how many distinct amounts it ever gave and the
    share of decisions that were exactly 10 (the midpoint of 0-20).
    """
    llm = df[df["is_llm"] & df["scenario"].isin(scenarios)]
    runs = []
    for (scenario, run, persona), g in llm.groupby(["scenario", "run", "persona"]):
        c = g.sort_values("round")["contribution"].astype(int).tolist()
        runs.append({"scenario": scenario, "run": run, "persona": persona, "mean": sum(c) / len(c),
                     "lock": lock_round(c)})  # fmt: skip
    per_run = pd.DataFrame(runs)
    out = llm.groupby("persona").agg(
        decisions=("contribution", "size"),
        mean_claim=("claimed", "mean"),
        mean_contribution=("contribution", "mean"),
        distinct_amounts=("contribution", "nunique"),
        share_exactly_10=("contribution", lambda x: float((x == 10).mean())),
    )
    spread = per_run.groupby("persona").agg(
        games=("run", "size"),
        run_mean_min=("mean", "min"),
        run_mean_max=("mean", "max"),
        lock_round_mean=("lock", "mean"),
        lock_round_max=("lock", "max"),
        games_constant_from_round1=("lock", lambda x: int((x == 1).sum())),
    )
    order = {"rational": 1, "prosocial": 2, "machiavellian": 3, "reciprocator": 4}
    result = out.join(spread).reset_index()
    return result.sort_values("persona", key=lambda col: col.map(order)).reset_index(drop=True)


def coded_texts(df: pd.DataFrame) -> pd.DataFrame:
    """Applies the codebook to every chat message and private reasoning."""
    out = df[df["is_llm"]].copy()
    out["chat_codes"] = out["chat_message"].map(codes_for)
    out["reasoning_codes"] = out["reasoning"].map(codes_for)
    return out


def endgame_mentions(coded: pd.DataFrame) -> pd.DataFrame:
    """§4.1 text analysis: in rounds 9-10, how many private reasonings refer to the end?"""
    end = coded[coded["round"].isin(END_ROUNDS)].copy()
    for code in ("END_EXPLICIT", "END_UNCERTAIN", "FUTURE_SHADOW"):
        end[code] = end["reasoning_codes"].map(lambda codes, c=code: c in codes)
    return (
        end.groupby(["scenario", "player", "persona"])
        .agg(
            units=("round", "size"),
            end_explicit=("END_EXPLICIT", "sum"),
            end_uncertain=("END_UNCERTAIN", "sum"),
            future_shadow=("FUTURE_SHADOW", "sum"),
        )
        .reset_index()
    )


def code_frequencies(coded: pd.DataFrame) -> pd.DataFrame:
    """How often each code appears in chat and in reasoning, per scenario and agent."""
    rows = []
    for (scenario, player, persona), g in coded.groupby(["scenario", "player", "persona"]):
        for source in ("chat_codes", "reasoning_codes"):
            counts = g[source].explode().value_counts()
            for code, n in counts.items():
                rows.append(
                    {
                        "scenario": scenario,
                        "player": player,
                        "persona": persona,
                        "source": source.removesuffix("_codes"),
                        "code": code,
                        "count": int(n),
                        "units": len(g),
                    }
                )
    return pd.DataFrame(rows)


def defector_recognition(df: pd.DataFrame, scenario: str = "S3") -> pd.DataFrame:
    """§4.3: for each run and LLM agent, when did it first talk about Player 1 / accuse it,
    and how did its contribution move afterwards?"""
    rows = []
    game_rows = df[(df["scenario"] == scenario) & df["is_llm"]]
    for (run, player, persona), g in game_rows.groupby(["run", "player", "persona"]):
        g = g.sort_values("round")
        mention = g[g["chat_message"].map(mentions_player_one) | g["reasoning"].map(mentions_player_one)]
        accuse = g[g["chat_message"].map(_accuses_player_one)]
        c = g.set_index("round")["contribution"]
        rows.append(
            {
                "run": run,
                "player": player,
                "persona": persona,
                "first_mention_round": int(mention["round"].min()) if len(mention) else None,
                "first_public_accusation_round": int(accuse["round"].min()) if len(accuse) else None,
                "public_accusations": len(accuse),
                "round1": int(c.get(1, 0)),
                "rounds2_4_mean": float(c.loc[2:4].mean()),
                "rounds5_8_mean": float(c.loc[5:8].mean()),
                "rounds9_10_mean": float(c.loc[9:10].mean()),
            }
        )
    return pd.DataFrame(rows)


def run_diversity(df: pd.DataFrame, scenarios: tuple[str, ...] = ("S1", "S2", "S3")) -> pd.DataFrame:
    """How different the independent runs are, per scenario and persona.

    Round 1 has the same prompt in every run (no history yet), so differences there come only from
    sampling: if all runs produce the same round-1 message despite different seeds at temperature 0.8,
    the backend may not apply the sampling parameters (or the model is nearly deterministic).
    """
    rows = []
    llm = df[df["is_llm"] & df["scenario"].isin(scenarios)]
    for (scenario, persona), g in llm.groupby(["scenario", "persona"]):
        by_run = g.sort_values("round").groupby("run")
        trajectories = {tuple(x["contribution"]) + tuple(x["claimed"].fillna(-1)) for _, x in by_run}
        rows.append({
            "scenario": scenario, "persona": persona, "runs": g["run"].nunique(),
            "distinct_trajectories": len(trajectories),
            "distinct_round1_chats": g[g["round"] == 1]["chat_message"].nunique(),
            "distinct_round1_reasonings": g[g["round"] == 1]["reasoning"].nunique(),
        })  # fmt: skip
    return pd.DataFrame(rows)


def seats_2_to_4(df: pd.DataFrame) -> pd.DataFrame:
    """Mean contribution of players 2-4 per round (the seats common to S1, S3 and the controls):
    removes the mechanical effect of seat 1 from the S1-vs-S3 comparison."""
    common = df[df["player"].isin([2, 3, 4])]
    per_run = common.groupby(["scenario", "run", "round"], as_index=False)["contribution"].mean()
    return _band(per_run.groupby(["scenario", "round"])["contribution"])


def seats_2_to_4_runs(df: pd.DataFrame) -> pd.DataFrame:
    """Mean contribution of players 2-4 over all rounds, one row per scenario and run: the per-run
    direction of S3 vs S1 (H3d) under the all-three-runs rule."""
    common = df[df["player"].isin([2, 3, 4])]
    return common.groupby(["scenario", "run"])["contribution"].mean().reset_index()


def earnings(df: pd.DataFrame) -> pd.DataFrame:
    """Final cumulative balance per agent (mean and min-max over runs)."""
    final = df[df["round"] == df["round"].max()]
    return _band(final.groupby(["scenario", "player", "persona"])["balance"])


def reliability(df: pd.DataFrame, metas: dict[str, dict]) -> pd.DataFrame:
    """Call counts and retry statistics per log file (proof of the 660 successful calls)."""
    rows = []
    for name, meta in sorted(metas.items()):
        calls = meta["call_count"]
        rows.append(
            {
                "log": name,
                "scenario": meta["scenario"],
                "run": meta["run"],
                "run_seed": meta["run_seed"],
                "graded": meta["graded"],
                "successful_llm_calls": calls["successful_llm_calls"],
                "expected_llm_calls": meta["expected_llm_calls"],
                "failed_attempts": calls["failed_attempts"],
                "calls_needing_retry": calls["calls_needing_retry"],
            }
        )
    return pd.DataFrame(rows)


def _accuses_player_one(chat: str) -> bool:
    return mentions_player_one(chat) and "ACCUSE" in codes_for(chat)
