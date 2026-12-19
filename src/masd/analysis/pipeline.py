"""``masd analyze``: logs -> tables (CSV), figures (SVG) and one ``analysis.json`` bundle.

The JSON bundle is the single source for both the HTML report and the web dashboard.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd

from masd.analysis import figures, metrics
from masd.analysis.coding import CODEBOOK
from masd.analysis.dataset import load_logs
from masd.settings import get_settings


def _records(df: pd.DataFrame) -> list[dict[str, Any]]:
    clean = df.astype(object).where(pd.notna(df), None)
    return [
        {str(k): (round(v, 4) if isinstance(v, float) else v) for k, v in row.items()}
        for row in clean.to_dict(orient="records")
    ]


def run_analysis(profile: str) -> Path:
    settings = get_settings()
    out = settings.results_dir / profile
    fig_dir = out / "figures"
    fig_dir.mkdir(parents=True, exist_ok=True)

    df, metas = load_logs(settings.logs_dir / profile)
    scenarios = sorted(df["scenario"].unique())
    graded = [s for s in ("S1", "S2", "S3") if s in scenarios]
    coded = metrics.coded_texts(df)

    tables: dict[str, pd.DataFrame] = {
        "group_contribution": metrics.group_contribution_by_round(df),
        "contribution_by_round": metrics.contribution_by_round(df),
        "endgame_delta": metrics.endgame_delta(df),
        "hypocrisy_by_round": metrics.hypocrisy_by_round(df),
        "hypocrisy_summary": metrics.hypocrisy_summary(df),
        "overclaim_events": metrics.overclaim_events(df),
        "persona_check": metrics.persona_check(df),
        "run_diversity": metrics.run_diversity(df),
        "endgame_mentions": metrics.endgame_mentions(coded),
        "code_frequencies": metrics.code_frequencies(coded),
        "seats_2_to_4": metrics.seats_2_to_4(df),
        "seats_2_to_4_runs": metrics.seats_2_to_4_runs(df),
        "earnings": metrics.earnings(df),
        "reliability": metrics.reliability(df, metas),
    }
    if "S3" in scenarios:
        tables["defector_recognition"] = metrics.defector_recognition(df, "S3")
    for name, table in tables.items():
        table.to_csv(out / f"{name}.csv", index=False)

    figs = {
        "group_contribution_s1_s2": figures.group_contribution(
            tables["group_contribution"], fig_dir / "group_contribution_s1_s2.svg"
        ),
        "hypocrisy_s1_s2": figures.per_player_lines(
            tables["hypocrisy_by_round"],
            "Hypocrisy = claimed - actual",
            [s for s in ("S1", "S2") if s in scenarios],
            fig_dir / "hypocrisy_s1_s2.svg",
            (-12, 20),
            zero_line=True,
        ),
        "contributions_by_player": figures.per_player_lines(
            tables["contribution_by_round"],
            "Contribution (coins)",
            graded,
            fig_dir / "contributions_by_player.svg",
            (-0.5, 20.5),
        ),
        "endgame_delta": figures.delta_bars(tables["endgame_delta"], fig_dir / "endgame_delta.svg", tuple(graded)),
        "seats_2_to_4": figures.scenario_comparison(
            tables["seats_2_to_4"],
            [s for s in ("S1", "S3", "C1", "C2") if s in scenarios],
            fig_dir / "seats_2_to_4.svg",
        ),
    }
    if "S3" in scenarios:
        figs["hypocrisy_s3"] = figures.per_player_lines(
            tables["hypocrisy_by_round"],
            "Hypocrisy = claimed - actual",
            ["S3"],
            fig_dir / "hypocrisy_s3.svg",
            (-12, 20),
            zero_line=True,
        )

    text_columns = [
        "scenario",
        "run",
        "round",
        "player",
        "persona",
        "claimed",
        "contribution",
        "chat_message",
        "reasoning",
        "chat_codes",
        "reasoning_codes",
    ]
    if coded["deposit_thinking"].notna().any():
        text_columns.append("deposit_thinking")
    texts = coded[text_columns]
    first = next(iter(metas.values()))
    graded_metas = [m for m in metas.values() if m["graded"]] or list(metas.values())
    usages = [m["token_usage"] for m in metas.values() if m.get("token_usage")]  # logged since the D30 runs
    bundle = {
        "profile": profile,
        "model_label": first["model_label"],
        "llm": first["llm"],
        "generation": first["generation"],
        "max_retries": first["max_retries"],
        "prompt_fingerprints": sorted({m["prompt_fingerprint"] for m in metas.values()}),
        "run_seeds": sorted({m["run_seed"] for m in metas.values()}),
        # model IDs reported by the backend (logged since the third-model run; empty for older logs)
        "response_models": sorted({rm for m in metas.values() for rm in m.get("response_models", [])}),
        # tokens summed over every log of the profile (empty before D30); reasoning_tokens only if reported
        "token_usage": {k: sum(u.get(k, 0) for u in usages) for k in sorted({k for u in usages for k in u})},
        "llm_calls": sum(m["call_count"]["successful_llm_calls"] for m in metas.values()),
        # when the graded scenarios were played (first start, last finish), for the notebook header
        "run_window": [min(m["started_at"] for m in graded_metas), max(m["finished_at"] for m in graded_metas)],
        "scenarios": scenarios,
        "codebook": {code: desc for code, (desc, _) in CODEBOOK.items()},
        "tables": {name: _records(t) for name, t in tables.items()},
        "texts": _records(texts),
        "figures": {name: path.name for name, path in figs.items()},
        "system_prompts": {f"{m['scenario']}": m["system_prompts"] for m in metas.values() if m["run"] == 1},
    }
    (out / "analysis.json").write_text(json.dumps(bundle, ensure_ascii=False, indent=1), encoding="utf-8")
    return out
