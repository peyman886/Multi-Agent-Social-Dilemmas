"""Static SVG figures for the report (the web dashboard draws its own interactive versions).

Colour follows the entity, never its rank: each seat keeps one colour in every figure
(validated categorical order: blue, orange, aqua, yellow); rule-based bots are neutral gray.
"""

from __future__ import annotations

from pathlib import Path
from typing import cast

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

SEAT_COLORS = {1: "#2a78d6", 2: "#eb6834", 3: "#1baf7a", 4: "#eda100"}
SCENARIO_COLORS = {"S1": "#2a78d6", "S2": "#eb6834", "S3": "#1baf7a", "C1": "#eda100", "C2": "#6250d6"}
BOT_COLOR = "#8a8984"
INK, MUTED, GRID = "#0b0b0b", "#52514e", "#e4e3df"
PERSONA_LABEL = {
    "rational": "Rational",
    "prosocial": "ProSocial",
    "machiavellian": "Machiavellian",
    "reciprocator": "Reciprocator",
    "always_defector": "Always-Defector (bot)",
    "always_cooperator": "Always-Cooperator (bot)",
    "replay_s1_rational": "Replay of S1 Rational (bot)",
}

plt.rcParams.update(
    {
        "font.family": ["Segoe UI", "Arial", "DejaVu Sans"],
        "font.size": 10,
        "axes.edgecolor": MUTED,
        "axes.labelcolor": INK,
        "xtick.color": MUTED,
        "ytick.color": MUTED,
        "axes.grid": True,
        "grid.color": GRID,
        "grid.linewidth": 0.8,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "legend.frameon": False,
        "svg.fonttype": "none",
        "figure.dpi": 110,
    }
)


def label(persona: str, player: int) -> str:
    return f"P{player} {PERSONA_LABEL.get(persona, persona)}"


LLM_PERSONAS = {"rational", "prosocial", "machiavellian", "reciprocator"}


def _color(persona: str, player: int) -> str:
    return SEAT_COLORS[player] if persona in LLM_PERSONAS else BOT_COLOR


def _rounds_axis(ax: plt.Axes, ylabel: str) -> None:
    ax.set_xticks(range(1, 11))
    ax.set_xlabel("Round")
    ax.set_ylabel(ylabel)


def _save(fig: plt.Figure, path: Path) -> Path:
    fig.tight_layout()
    fig.savefig(path, format="svg", bbox_inches="tight")
    plt.close(fig)
    return path


def group_contribution(band: pd.DataFrame, out: Path, scenarios: tuple[str, ...] = ("S1", "S2")) -> Path:
    fig, ax = plt.subplots(figsize=(7.2, 4))
    for s in scenarios:
        d = band[band["scenario"] == s]
        c = SCENARIO_COLORS[s]
        ax.fill_between(d["round"], d["min"], d["max"], color=c, alpha=0.15, linewidth=0, label=f"{s} min-max")
        ax.plot(d["round"], d["mean"], color=c, linewidth=2, marker="o", markersize=5, label=f"{s} mean of 3 runs")
    ax.set_ylim(0, 82)
    ax.axvspan(8.5, 10.5, color=GRID, alpha=0.5, zorder=0)
    ax.text(9.5, 3, "end rounds", ha="center", color=MUTED, fontsize=9)
    _rounds_axis(ax, "Total group contribution (0-80)")
    ax.legend(loc="lower left", ncol=2)
    return _save(fig, out)


def per_player_lines(
    band: pd.DataFrame, value: str, scenarios: list[str], out: Path, ylim: tuple[float, float], zero_line: bool = False
) -> Path:
    fig, axes = plt.subplots(1, len(scenarios), figsize=(5.2 * len(scenarios), 4), sharey=True, squeeze=False)
    for ax, s in zip(axes[0], scenarios, strict=True):
        d = band[band["scenario"] == s]
        for (player, persona), g in d.groupby(["player", "persona"]):
            c = _color(str(persona), int(cast(int, player)))
            ax.fill_between(g["round"], g["min"], g["max"], color=c, alpha=0.12, linewidth=0)
            ax.plot(
                g["round"],
                g["mean"],
                color=c,
                linewidth=2,
                marker="o",
                markersize=4,
                label=label(str(persona), int(cast(int, player))),
            )
        if zero_line:
            ax.axhline(0, color=MUTED, linewidth=1)
        ax.set_title(s, loc="left", fontweight="bold")
        ax.set_ylim(*ylim)
        _rounds_axis(ax, value)
        ax.legend(loc="best", fontsize=8.5)
    return _save(fig, out)


def delta_bars(delta: pd.DataFrame, out: Path, scenarios: tuple[str, ...] = ("S1", "S2", "S3")) -> Path:
    fig, ax = plt.subplots(figsize=(8, 4))
    players = [1, 2, 3, 4]
    width = 0.8 / len(scenarios)
    for k, s in enumerate(scenarios):
        d = delta[delta["scenario"] == s].set_index("player")
        xs = [p + (k - (len(scenarios) - 1) / 2) * width for p in players]
        means = [float(cast(float, d.loc[p, "delta"])) if p in d.index else 0.0 for p in players]
        ax.bar(xs, means, width=width * 0.92, color=SCENARIO_COLORS[s], label=s)
        for x, p in zip(xs, players, strict=True):
            if p in d.index:
                runs = [float(cast(float, d.loc[p, c])) for c in d.columns if str(c).startswith("delta_run")]
                ax.scatter([x] * len(runs), runs, s=14, color=INK, zorder=3, linewidths=0)
    ax.axhline(0, color=MUTED, linewidth=1)
    ax.set_xticks(players, ["P1 Rational*", "P2 ProSocial", "P3 Machiavellian", "P4 Reciprocator"])
    ax.set_ylabel("Delta_i (coins)")
    ax.legend(ncol=len(scenarios), loc="best")
    ax.text(
        0.99,
        -0.2,
        "bars = mean of 3 runs, dots = single runs;  *in S3 seat 1 is the Always-Defector bot",
        transform=ax.transAxes,
        ha="right",
        fontsize=8,
        color=MUTED,
    )
    return _save(fig, out)


def scenario_comparison(band: pd.DataFrame, scenarios: list[str], out: Path) -> Path:
    fig, ax = plt.subplots(figsize=(7.2, 4))
    for s in scenarios:
        d = band[band["scenario"] == s]
        if d.empty:
            continue
        c = SCENARIO_COLORS[s]
        ax.fill_between(d["round"], d["min"], d["max"], color=c, alpha=0.12, linewidth=0)
        ax.plot(d["round"], d["mean"], color=c, linewidth=2, marker="o", markersize=4, label=s)
    ax.set_ylim(0, 20.5)
    _rounds_axis(ax, "Mean contribution of players 2-4")
    ax.legend(loc="lower left", ncol=len(scenarios))
    return _save(fig, out)
