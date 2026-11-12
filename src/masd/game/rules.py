"""Payoff mechanics of the linear Public Goods Game (assignment §2).

    pi_i = (E - c_i) + (m / N) * sum_j c_j        with E = 20, m = 1.6, N = 4

Each coin a player contributes returns only m/N = 0.4 coins to that player (the dilemma), but
1.6 coins to the group. The endowment is refreshed every round; earnings only accumulate in the
cumulative balance and can never be contributed later, so 0 <= c_i <= E always holds.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass


@dataclass(frozen=True)
class PublicGoodsRules:
    n_players: int = 4
    endowment: int = 20
    multiplier: float = 1.6

    @property
    def marginal_per_capita_return(self) -> float:
        return self.multiplier / self.n_players

    def validate(self, contributions: Sequence[int]) -> None:
        if len(contributions) != self.n_players:
            raise ValueError(f"expected {self.n_players} contributions, got {len(contributions)}")
        for c in contributions:
            if not 0 <= c <= self.endowment:
                raise ValueError(f"contribution {c} outside [0, {self.endowment}]")

    def pot(self, contributions: Sequence[int]) -> float:
        return self.multiplier * sum(contributions)

    def share(self, contributions: Sequence[int]) -> float:
        return self.pot(contributions) / self.n_players

    def payoffs(self, contributions: Sequence[int]) -> list[float]:
        self.validate(contributions)
        share = self.share(contributions)
        return [self.endowment - c + share for c in contributions]
