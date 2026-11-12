"""Immutable records of what happened in a game: moves, rounds and the public history."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ChatMove:
    """Phase 1 output. ``claimed_contribution`` is ``None`` for a bot that states no number."""

    chat_message: str
    claimed_contribution: int | None


@dataclass(frozen=True)
class DepositMove:
    """Phase 2 output. ``reasoning`` is private: it is logged but never shown to other players."""

    reasoning: str
    contribution: int


@dataclass(frozen=True)
class RoundResult:
    round: int
    chats: tuple[ChatMove, ...]
    deposits: tuple[DepositMove, ...]
    payoffs: tuple[float, ...]

    @property
    def contributions(self) -> tuple[int, ...]:
        return tuple(d.contribution for d in self.deposits)

    @property
    def total_contribution(self) -> int:
        return sum(self.contributions)


@dataclass(frozen=True)
class GameHistory:
    """Public record shared by all players. Reasoning is stored but never rendered into prompts."""

    n_players: int
    rounds: tuple[RoundResult, ...] = ()

    def with_round(self, result: RoundResult) -> GameHistory:
        return GameHistory(self.n_players, (*self.rounds, result))

    def balance(self, player_index: int) -> float:
        return sum(r.payoffs[player_index] for r in self.rounds)

    def balances(self) -> list[float]:
        return [self.balance(i) for i in range(self.n_players)]
