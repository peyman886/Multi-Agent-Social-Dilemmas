"""The player interface the game engine depends on (dependency inversion: the engine never
knows whether a seat is an LLM or a script)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass

from masd.game.records import ChatMove, DepositMove, GameHistory
from masd.llm.client import CallTrace


@dataclass(frozen=True)
class Turn[M: (ChatMove, DepositMove)]:
    """A move plus the LLM call that produced it (``None`` for rule-based players)."""

    move: M
    trace: CallTrace | None = None


class Player(ABC):
    def __init__(self, player_id: int, kind: str) -> None:
        self.player_id = player_id
        self.kind = kind  # persona name or bot name; logged, never shown to other players

    @property
    def uses_llm(self) -> bool:
        return False

    @property
    def system_prompt(self) -> str | None:
        """The private system prompt (LLM seats only); recorded in the log meta."""
        return None

    @abstractmethod
    def speak(self, round_no: int, history: GameHistory) -> Turn[ChatMove]:
        """Phase 1: public cheap-talk message with a claimed contribution."""

    @abstractmethod
    def contribute(self, round_no: int, history: GameHistory, chats: tuple[ChatMove, ...]) -> Turn[DepositMove]:
        """Phase 2: private contribution after seeing every message of this round."""
