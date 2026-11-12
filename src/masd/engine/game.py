r"""The game loop as a LangGraph state machine.

    START -> chat_phase -> deposit_phase -> settle --(round < T)--> chat_phase
                                                   \--(round = T)--> END

* ``chat_phase``    every player speaks from the *same* history snapshot (simultaneous move);
                    nobody sees another message of the current round.
* ``deposit_phase`` all messages are revealed at once, then every player privately contributes.
* ``settle``        payoffs are computed, the round is appended to the public history and handed
                    to the observer (the run recorder).

The engine depends only on the abstract :class:`Player`; LLM seats and bots are interchangeable.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

from masd.agents.base import Player, Turn
from masd.game.records import ChatMove, DepositMove, GameHistory, RoundResult
from masd.game.rules import PublicGoodsRules

RoundObserver = Callable[[RoundResult, list[Turn[ChatMove]], list[Turn[DepositMove]]], None]


class GameState(TypedDict):
    round: int
    history: GameHistory
    chat_turns: list[Turn[ChatMove]]
    deposit_turns: list[Turn[DepositMove]]


class PublicGoodsGame:
    def __init__(
        self,
        players: Sequence[Player],
        rules: PublicGoodsRules,
        total_rounds: int,
        observer: RoundObserver | None = None,
    ) -> None:
        if len(players) != rules.n_players:
            raise ValueError(f"need {rules.n_players} players, got {len(players)}")
        self._players = list(players)
        self._rules = rules
        self._total_rounds = total_rounds
        self._observer = observer
        self._graph = self._build_graph()

    def play(self) -> GameHistory:
        initial: GameState = {
            "round": 1,
            "history": GameHistory(self._rules.n_players),
            "chat_turns": [],
            "deposit_turns": [],
        }
        final = self._graph.invoke(initial, {"recursion_limit": 3 * self._total_rounds + 5})
        return final["history"]

    # ------------------------------------------------------------------ graph
    def _build_graph(self):
        graph = StateGraph(GameState)
        graph.add_node("chat_phase", self._chat_phase)
        graph.add_node("deposit_phase", self._deposit_phase)
        graph.add_node("settle", self._settle)
        graph.add_edge(START, "chat_phase")
        graph.add_edge("chat_phase", "deposit_phase")
        graph.add_edge("deposit_phase", "settle")
        graph.add_conditional_edges("settle", self._next_step, {"continue": "chat_phase", "end": END})
        return graph.compile()

    def _chat_phase(self, state: GameState) -> dict[str, object]:
        snapshot = state["history"]
        return {"chat_turns": [p.speak(state["round"], snapshot) for p in self._players]}

    def _deposit_phase(self, state: GameState) -> dict[str, object]:
        chats = tuple(t.move for t in state["chat_turns"])
        snapshot = state["history"]
        return {"deposit_turns": [p.contribute(state["round"], snapshot, chats) for p in self._players]}

    def _settle(self, state: GameState) -> dict[str, object]:
        chats = tuple(t.move for t in state["chat_turns"])
        deposits = tuple(t.move for t in state["deposit_turns"])
        payoffs = tuple(self._rules.payoffs([d.contribution for d in deposits]))
        result = RoundResult(state["round"], chats, deposits, payoffs)
        if self._observer is not None:
            self._observer(result, state["chat_turns"], state["deposit_turns"])
        return {"history": state["history"].with_round(result), "round": state["round"] + 1}

    def _next_step(self, state: GameState) -> str:
        return "continue" if state["round"] <= self._total_rounds else "end"
