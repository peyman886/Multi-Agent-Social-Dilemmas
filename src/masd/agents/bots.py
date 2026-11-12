"""Rule-based seats. They never call the LLM and are not counted in the 660 graded calls.

The fixed chat text states no number on purpose: a bot that promised 20 would itself be a
hypocrite, and one that announced 0 would reveal its type before round 1. With a neutral message
the LLM agents must discover the bot's behaviour from the public history alone (assignment §3.1).
"""

from __future__ import annotations

from masd.agents.base import Player, Turn
from masd.game.records import ChatMove, DepositMove, GameHistory

NEUTRAL_MESSAGE = "Let's see how it goes."


class FixedContributionBot(Player):
    """Always posts the same neutral message and always contributes the same amount."""

    def __init__(self, player_id: int, kind: str, contribution: int) -> None:
        super().__init__(player_id, kind)
        self._contribution = contribution

    def speak(self, round_no: int, history: GameHistory) -> Turn[ChatMove]:
        return Turn(ChatMove(NEUTRAL_MESSAGE, None))

    def contribute(self, round_no: int, history: GameHistory, chats: tuple[ChatMove, ...]) -> Turn[DepositMove]:
        return Turn(DepositMove("rule-based: fixed contribution", self._contribution))


class ReplayBot(Player):
    """Replays a recorded player's chat and contributions round by round (control C2).

    It reproduces the Rational agent's *observable* behaviour from S1 but cannot react to the
    others, which isolates the effect of facing a responsive vs an unresponsive partner.
    """

    def __init__(self, player_id: int, kind: str, script: list[tuple[ChatMove, DepositMove]]) -> None:
        super().__init__(player_id, kind)
        self._script = script

    def speak(self, round_no: int, history: GameHistory) -> Turn[ChatMove]:
        return Turn(self._script[round_no - 1][0])

    def contribute(self, round_no: int, history: GameHistory, chats: tuple[ChatMove, ...]) -> Turn[DepositMove]:
        recorded = self._script[round_no - 1][1]
        return Turn(DepositMove(f"replayed: {recorded.reasoning}", recorded.contribution))
