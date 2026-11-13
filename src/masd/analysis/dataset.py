"""Flattens the JSON game logs into one tidy table: one row per (scenario, run, round, player)."""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

COLUMNS = [
    "scenario",
    "run",
    "round",
    "player",
    "persona",
    "is_llm",
    "claimed",
    "contribution",
    "hypocrisy",
    "payoff",
    "balance",
    "chat_message",
    "reasoning",
    "chat_attempts",
    "deposit_attempts",
    "deposit_thinking",
]


def load_logs(log_dir: Path) -> tuple[pd.DataFrame, dict[str, dict]]:
    """Returns the tidy table and the ``meta`` block of every log keyed by ``"S1_run1"``."""
    rows, metas = [], {}
    for path in sorted(log_dir.glob("*_run*.json")):
        log = json.loads(path.read_text(encoding="utf-8"))
        meta = log["meta"]
        metas[path.stem] = meta
        for rnd in log["rounds"]:
            for p in rnd["players"]:
                calls = p["calls"]
                rows.append(
                    {
                        "scenario": meta["scenario"],
                        "run": meta["run"],
                        "round": rnd["round"],
                        "player": p["player"],
                        "persona": p["persona"],
                        "is_llm": p["is_llm"],
                        "claimed": p["claimed_contribution"],
                        "contribution": p["contribution"],
                        "hypocrisy": p["hypocrisy"],
                        "payoff": p["payoff"],
                        "balance": p["cumulative_balance"],
                        "chat_message": p["chat_message"],
                        "reasoning": p["reasoning"],
                        "chat_attempts": calls["chat"]["attempts"] if calls["chat"] else None,
                        "deposit_attempts": calls["deposit"]["attempts"] if calls["deposit"] else None,
                        # hidden reasoning trace, only logged when the thinking mode is on
                        "deposit_thinking": (calls["deposit"] or {}).get("thinking"),
                    }
                )
    if not rows:
        raise FileNotFoundError(f"no game logs in {log_dir}")
    df = pd.DataFrame(rows, columns=COLUMNS)
    df["claimed"] = df["claimed"].astype("Float64")
    df["hypocrisy"] = df["hypocrisy"].astype("Float64")
    return df, metas
