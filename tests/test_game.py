"""Game mechanics, prompts and the engine, with no LLM involved."""

from __future__ import annotations

import re

import pytest

from masd.agents.base import Player, Turn
from masd.agents.bots import FixedContributionBot
from masd.config import load_experiment_config, load_scenarios
from masd.engine.game import PublicGoodsGame
from masd.game.records import ChatMove, DepositMove, GameHistory, RoundResult
from masd.game.rules import PublicGoodsRules
from masd.prompts import GameFrame, PromptBuilder
from masd.settings import get_settings

RULES = PublicGoodsRules()
SETTINGS = get_settings()


def test_assignment_worked_example() -> None:
    # §2.5: players 1 and 3 give 0, players 2 and 4 give 20 -> 36, 16, 36, 16
    assert RULES.payoffs([0, 20, 0, 20]) == [36, 16, 36, 16]


def test_full_cooperation_beats_free_riding_for_the_group() -> None:
    assert RULES.payoffs([20, 20, 20, 20]) == [32, 32, 32, 32]
    assert RULES.payoffs([0, 0, 0, 0]) == [20, 20, 20, 20]
    assert RULES.marginal_per_capita_return == pytest.approx(0.4)


@pytest.mark.parametrize("bad", [[21, 0, 0, 0], [-1, 0, 0, 0], [0, 0, 0]])
def test_contributions_are_bounded(bad: list[int]) -> None:
    with pytest.raises(ValueError):
        RULES.payoffs(bad)


def test_graded_scenarios_make_660_llm_calls() -> None:
    config = load_experiment_config(SETTINGS.configs_dir)
    scenarios = load_scenarios(SETTINGS.configs_dir)
    calls = sum(scenarios[s].llm_seats * 2 * config.rounds * config.runs for s in ("S1", "S2", "S3"))
    assert calls == 660


def _history_with_one_round() -> GameHistory:
    chats = tuple(ChatMove(f"I will give {c}.", c) for c in (20, 20, 20, 20))
    deposits = tuple(DepositMove("r", c) for c in (5, 20, 0, 20))
    return GameHistory(4).with_round(RoundResult(1, chats, deposits, tuple(RULES.payoffs([5, 20, 0, 20]))))


def _builder(horizon_known: bool) -> PromptBuilder:
    return PromptBuilder(SETTINGS.prompts_dir, GameFrame(RULES, horizon_known, 10), chat_history_window=3)


def test_unknown_horizon_prompts_never_leak_the_length() -> None:
    builder = _builder(horizon_known=False)
    system = builder.system(1, "rational")
    user = builder.chat_messages(system, 1, 2, _history_with_one_round())[1]["content"]
    for text in (system, user):
        assert "10" not in text.replace("x 1.6", "")
        assert "unknown" in text


def test_known_horizon_prompt_states_the_end() -> None:
    builder = _builder(horizon_known=True)
    user = builder.chat_messages(builder.system(1, "rational"), 1, 9, GameHistory(4))[1]["content"]
    assert "Round 9 of 10. The game definitely ends at round 10." in user


def test_rules_prompt_is_neutral_and_persona_is_private() -> None:
    builder = _builder(horizon_known=True)
    rules_part = builder.system(3, "machiavellian").split("About you")[0].lower()
    words = set(re.findall(r"[a-z]+", rules_part))
    for word in ("machiavellian", "rational", "prosocial", "reciprocator", "persona", "lie", "honest"):
        assert word not in words


def test_history_table_shows_said_and_gave_but_never_reasoning() -> None:
    history = _history_with_one_round()
    builder = _builder(horizon_known=True)
    chats = tuple(ChatMove("ok 20", 20) for _ in range(4))
    user = builder.deposit_messages(builder.system(2, "prosocial"), 2, 2, history, chats)[1]["content"]
    assert "P1: said 20, gave 5" in user
    assert "P3: said 20, gave 0" in user
    assert "reasoning" not in user.split("PHASE 2")[0]


class _Echo(Player):
    """Claims and gives a fixed amount; records what it was shown."""

    def __init__(self, player_id: int, amount: int) -> None:
        super().__init__(player_id, "echo")
        self.amount = amount
        self.seen_chats: list[tuple[ChatMove, ...]] = []

    def speak(self, round_no: int, history: GameHistory) -> Turn[ChatMove]:
        assert len(history.rounds) == round_no - 1
        return Turn(ChatMove(f"I give {self.amount}", self.amount))

    def contribute(self, round_no: int, history: GameHistory, chats: tuple[ChatMove, ...]) -> Turn[DepositMove]:
        self.seen_chats.append(chats)
        return Turn(DepositMove("fixed", self.amount))


def test_engine_plays_every_round_and_reveals_all_messages_at_once() -> None:
    players = [_Echo(1, 0), _Echo(2, 20), _Echo(3, 10), FixedContributionBot(4, "always_defector", 0)]
    observed: list[RoundResult] = []
    history = PublicGoodsGame(players, RULES, 10, lambda r, *_: observed.append(r)).play()
    assert len(history.rounds) == len(observed) == 10
    assert all(len(chats) == 4 for chats in players[0].seen_chats)  # type: ignore[attr-defined]
    assert history.balances()[0] == pytest.approx(10 * (20 + 0.4 * 30))
    assert observed[0].chats[3].claimed_contribution is None
