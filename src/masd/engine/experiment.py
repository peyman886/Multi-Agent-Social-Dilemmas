"""Wires configs, prompts, players and the LLM client into runs of the game.

``ExperimentRunner.run("S1", 1)`` plays one 10-round game and writes ``logs/<profile>/S1_run1.json``.
"""

from __future__ import annotations

import json
import platform
from collections.abc import Callable, Iterable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from masd import __version__
from masd.agents.base import Player
from masd.agents.bots import FixedContributionBot, ReplayBot
from masd.agents.llm_player import LLMPlayer
from masd.config import ExperimentConfig, ScenarioSpec, load_experiment_config, load_scenarios
from masd.engine.game import PublicGoodsGame
from masd.engine.recorder import RunRecorder
from masd.game.records import ChatMove, DepositMove
from masd.game.rules import PublicGoodsRules
from masd.llm.client import StructuredChatClient
from masd.prompts import GameFrame, PromptBuilder
from masd.settings import Settings, get_settings

RULES = PublicGoodsRules()
ROUND_CALLS = 2  # one chat call + one deposit call per LLM seat and round


@dataclass(frozen=True)
class RunSummary:
    scenario: str
    run: int
    path: Path
    successful_calls: int
    failed_attempts: int
    skipped: bool = False


class ExperimentRunner:
    def __init__(self, profile: str, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self.config: ExperimentConfig = load_experiment_config(self.settings.configs_dir)
        self.scenarios: dict[str, ScenarioSpec] = load_scenarios(self.settings.configs_dir)
        self.profile_name = profile
        self.profile = self.config.profile(profile)
        self.log_dir = self.settings.logs_dir / profile

    def log_path(self, scenario: str, run: int) -> Path:
        return self.log_dir / f"{scenario}_run{run}.json"

    def expected_calls(self, scenario: str) -> int:
        return self.scenarios[scenario].llm_seats * ROUND_CALLS * self.config.rounds

    def run_many(
        self,
        scenario_ids: Iterable[str],
        runs: Iterable[int],
        skip_existing: bool = True,
        progress: Callable[[str], None] = print,
        workers: int = 1,
    ) -> list[RunSummary]:
        """Play every missing game. Games are independent (own client, seeds and log), so with
        ``workers > 1`` they run in parallel threads; the logs are the same as in a sequential run."""
        summaries = []
        todo: list[tuple[str, int]] = []
        for sid in scenario_ids:
            for run in runs:
                path = self.log_path(sid, run)
                if skip_existing and path.exists():
                    meta = json.loads(path.read_text(encoding="utf-8"))["meta"]["call_count"]
                    summaries.append(
                        RunSummary(
                            sid,
                            run,
                            path,
                            meta["successful_llm_calls"],
                            meta["failed_attempts"],
                            skipped=True,
                        )
                    )
                    progress(f"{sid} run {run}: already logged, skipped")
                    continue
                todo.append((sid, run))
        if workers <= 1:
            summaries += [self.run(sid, run, progress) for sid, run in todo]
        else:
            with ThreadPoolExecutor(max_workers=workers) as pool:
                summaries += pool.map(lambda game: self.run(game[0], game[1], progress), todo)
        return summaries

    def run(self, scenario_id: str, run: int, progress: Callable[[str], None] = print) -> RunSummary:
        spec = self.scenarios[scenario_id]
        run_seed = self.config.run_seed(run)
        prompts = self.prompt_builder(scenario_id)
        llm = self.new_client()
        players = self.players_for(scenario_id, run, llm, prompts)

        recorder = RunRecorder(
            self.log_path(scenario_id, run),
            players,
            RULES,
            self._meta(spec, run, run_seed, llm, prompts, players),
        )
        recorder.failures_path.unlink(missing_ok=True)  # a re-run starts a fresh failure log
        llm.on_failure = recorder.on_failure

        def observe(result, chat_turns, deposit_turns):
            recorder.on_round(result, chat_turns, deposit_turns)
            contributions = " ".join(f"{c:>2}" for c in result.contributions)
            progress(f"{scenario_id} run {run} | round {result.round:>2} | contributions {contributions}")

        PublicGoodsGame(players, RULES, self.config.rounds, observe).play()
        log = recorder.save(finished_at=_now())

        calls = log["meta"]["call_count"]
        expected = self.expected_calls(scenario_id)
        if calls["successful_llm_calls"] != expected:
            raise RuntimeError(f"{scenario_id} run {run}: {calls['successful_llm_calls']} calls, expected {expected}")
        return RunSummary(scenario_id, run, recorder.log_path, calls["successful_llm_calls"], calls["failed_attempts"])

    # ------------------------------------------------------------------ building blocks
    def prompt_builder(self, scenario_id: str) -> PromptBuilder:
        spec = self.scenarios[scenario_id]
        frame = GameFrame(RULES, spec.horizon_known, self.config.rounds)
        return PromptBuilder(self.settings.prompts_dir, frame, self.config.chat_history_window)

    def new_client(self) -> StructuredChatClient:
        return StructuredChatClient.from_profile(
            self.profile, self.config.generation_for(self.profile_name), self.config.max_retries, self.settings
        )

    def players_for(
        self, scenario_id: str, run: int, llm: StructuredChatClient, prompts: PromptBuilder
    ) -> list[Player]:
        """The 4 seats of a scenario, in order (Player 1..4)."""
        spec = self.scenarios[scenario_id]
        run_seed = self.config.run_seed(run)
        return [
            self._make_player(seat, i + 1, spec, run, run_seed, llm, prompts) for i, seat in enumerate(spec.players)
        ]

    # ------------------------------------------------------------------ helpers
    def _make_player(
        self,
        seat: str,
        player_id: int,
        spec: ScenarioSpec,
        run: int,
        run_seed: int,
        llm: StructuredChatClient,
        prompts: PromptBuilder,
    ) -> Player:
        if not seat.startswith("bot:"):
            return LLMPlayer(player_id, seat, llm, prompts, seed_scope=(spec.id, run_seed))
        bot = seat.removeprefix("bot:")
        if bot == "always_defector":
            return FixedContributionBot(player_id, bot, contribution=0)
        if bot == "always_cooperator":
            return FixedContributionBot(player_id, bot, contribution=RULES.endowment)
        if bot == "replay_s1_rational":
            return ReplayBot(player_id, bot, self._load_script("S1", run, player_id))
        raise ValueError(f"unknown bot {bot!r} in scenario {spec.id}")

    def _load_script(self, scenario: str, run: int, player_id: int) -> list[tuple[ChatMove, DepositMove]]:
        path = self.log_path(scenario, run)
        if not path.exists():
            raise FileNotFoundError(f"the replay control needs {path}; run {scenario} first")
        rounds = json.loads(path.read_text(encoding="utf-8"))["rounds"]
        seat = [r["players"][player_id - 1] for r in rounds]
        return [
            (
                ChatMove(p["chat_message"], p["claimed_contribution"]),
                DepositMove(p["reasoning"], p["contribution"]),
            )
            for p in seat
        ]

    def _meta(
        self,
        spec: ScenarioSpec,
        run: int,
        run_seed: int,
        llm: StructuredChatClient,
        prompts: PromptBuilder,
        players: list[Player],
    ) -> dict[str, Any]:
        return {
            "scenario": spec.id,
            "scenario_title": spec.title,
            "horizon": spec.horizon,
            "graded": spec.graded,
            "run": run,
            "run_seed": run_seed,
            "rounds": self.config.rounds,
            "profile": self.profile_name,
            "model_label": self.profile.label,
            "llm": llm.describe(),
            "generation": self.config.generation_for(self.profile_name).model_dump(),
            "max_retries": self.config.max_retries,
            "retry_policy": f"1 attempt + up to {self.config.max_retries} retries; failures logged in debug/",
            "chat_history_window": self.config.chat_history_window,
            "rules": {
                "n_players": RULES.n_players,
                "endowment": RULES.endowment,
                "multiplier": RULES.multiplier,
            },
            "players": [{"player": p.player_id, "kind": p.kind, "is_llm": p.uses_llm} for p in players],
            "system_prompts": {str(p.player_id): p.system_prompt for p in players},
            "prompt_fingerprint": prompts.fingerprint(),
            "expected_llm_calls": self.expected_calls(spec.id),
            "masd_version": __version__,
            "python": platform.python_version(),
            "started_at": _now(),
        }


def _now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")
