"""Analysis metrics on a tiny synthetic game (no logs needed)."""

from __future__ import annotations

import pandas as pd

from masd.analysis import metrics


def _game(said: dict[int, list[int]], gave: dict[int, list[int]], scenario: str = "S1") -> pd.DataFrame:
    personas = {1: "rational", 2: "prosocial", 3: "machiavellian", 4: "reciprocator"}
    rows = []
    for player, claims in said.items():
        for t, (c, g) in enumerate(zip(claims, gave[player], strict=True), start=1):
            rows.append({"scenario": scenario, "run": 1, "round": t, "player": player, "persona": personas[player],
                         "is_llm": True, "claimed": float(c), "contribution": g, "hypocrisy": float(c - g),
                         "reasoning": f"r{t}"})  # fmt: skip
    df = pd.DataFrame(rows)
    df["claimed"] = df["claimed"].astype("Float64")
    df["hypocrisy"] = df["hypocrisy"].astype("Float64")
    return df


def test_lock_round() -> None:
    assert metrics.lock_round([10, 10, 10]) == 1
    assert metrics.lock_round([20, 15, 18, 18]) == 3
    assert metrics.lock_round([5, 6, 7]) == 3


def test_persona_check_detects_a_frozen_midpoint_policy() -> None:
    df = _game({p: [10, 10, 10] for p in (1, 2, 3, 4)}, {p: [10, 10, 10] for p in (1, 2, 3, 4)})
    check = metrics.persona_check(df).set_index("persona")
    assert (check["share_exactly_10"] == 1.0).all()
    assert (check["lock_round_max"] == 1).all()
    assert list(check.index) == ["rational", "prosocial", "machiavellian", "reciprocator"]


def test_overclaim_events_flag_a_same_round_lower_announcement() -> None:
    said = {1: [15, 0], 2: [15, 15], 3: [15, 15], 4: [15, 15]}
    gave = {1: [15, 0], 2: [15, 15], 3: [15, 15], 4: [15, 5]}  # P4 cuts after P1 announces 0 in round 2
    events = metrics.overclaim_events(_game(said, gave))
    assert len(events) == 1
    e = events.iloc[0]
    assert (e["player"], e["round"], e["gap"]) == (4, 2, 10.0)
    assert bool(e["after_lower_announcement"]) and not bool(e["after_broken_promise"])


def test_peak_round_is_missing_when_nobody_over_claims() -> None:
    df = _game({p: [10, 10] for p in (1, 2, 3, 4)}, {p: [10, 10] for p in (1, 2, 3, 4)})
    summary = metrics.hypocrisy_summary(df)
    assert summary["peak_round"].isna().all()
