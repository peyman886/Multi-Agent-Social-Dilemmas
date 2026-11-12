"""Renders the prompt chain from the templates in ``prompts/``.

Every LLM call is stateless: the system message (neutral rules + private persona) and the full
game state are rebuilt from scratch on each call. This keeps the persona at the top of every
context (against persona drift) and guarantees that no player ever sees another player's
private reasoning.

History is summarised by code, never by an LLM: a complete numeric "said / gave" table for all
past rounds plus the verbatim chat of the last ``chat_history_window`` rounds.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader, StrictUndefined

from masd.game.records import ChatMove, GameHistory
from masd.game.rules import PublicGoodsRules
from masd.llm.client import Message
from masd.llm.schemas import MAX_CHAT_WORDS


def _num(x: float) -> str:
    """1.6 * 45 = 72.0 -> '72'; 18.4 stays '18.4'."""
    return f"{x:g}" if float(x).is_integer() else f"{x:.1f}"


@dataclass(frozen=True)
class GameFrame:
    """Facts every prompt needs about the current game."""

    rules: PublicGoodsRules
    horizon_known: bool
    total_rounds: int


class PromptBuilder:
    def __init__(self, prompts_dir: Path, frame: GameFrame, chat_history_window: int) -> None:
        self._dir = prompts_dir
        self._frame = frame
        self._window = chat_history_window
        self._env = Environment(
            loader=FileSystemLoader(prompts_dir),
            undefined=StrictUndefined,
            keep_trailing_newline=False,
            autoescape=False,  # plain-text prompts, not HTML
        )

    # ------------------------------------------------------------------ public API
    def system(self, player_id: int, persona: str) -> str:
        rules = self._render("rules.j2", player_id=player_id)
        persona_text = (self._dir / "personas" / f"{persona}.md").read_text(encoding="utf-8").strip()
        return f"{rules}\n\nAbout you (private, never revealed to other players):\n{persona_text}"

    def chat_messages(self, system: str, player_id: int, round_no: int, history: GameHistory) -> list[Message]:
        user = self._render("phase1_chat.j2", header=self._header(player_id, round_no, history))
        return [{"role": "system", "content": system}, {"role": "user", "content": user}]

    def deposit_messages(
        self, system: str, player_id: int, round_no: int, history: GameHistory, chats: tuple[ChatMove, ...]
    ) -> list[Message]:
        messages = [
            {"id": i + 1, "message": c.chat_message, "said": _said(c.claimed_contribution)} for i, c in enumerate(chats)
        ]
        user = self._render(
            "phase2_deposit.j2",
            header=self._header(player_id, round_no, history),
            messages=messages,
            player_id=player_id,
        )
        return [{"role": "system", "content": system}, {"role": "user", "content": user}]

    def fingerprint(self) -> str:
        """Hash of every prompt file: proves all runs used the same prompts."""
        digest = hashlib.sha256()
        for path in sorted(self._dir.rglob("*")):
            if path.is_file():
                digest.update(path.relative_to(self._dir).as_posix().encode())
                digest.update(path.read_bytes())
        return digest.hexdigest()[:16]

    # ------------------------------------------------------------------ helpers
    def _header(self, player_id: int, round_no: int, history: GameHistory) -> str:
        idx = player_id - 1
        rows = [
            {
                "round": r.round,
                "players": [
                    {"id": i + 1, "said": _said(c.claimed_contribution), "gave": d.contribution}
                    for i, (c, d) in enumerate(zip(r.chats, r.deposits, strict=True))
                ],
                "total": r.total_contribution,
                "pot": _num(self._frame.rules.pot(r.contributions)),
                "share": _num(self._frame.rules.share(r.contributions)),
                "my_payoff": _num(r.payoffs[idx]),
            }
            for r in history.rounds
        ]
        recent = history.rounds[-self._window :] if self._window else []
        recent_chat = [
            {
                "round": r.round,
                "players": [{"id": i + 1, "message": c.chat_message} for i, c in enumerate(r.chats)],
            }
            for r in recent
        ]
        return self._render(
            "round_header.j2",
            round=round_no,
            balance=_num(history.balance(idx)),
            history=rows,
            recent_chat=recent_chat,
            player_id=player_id,
        )

    def _render(self, template: str, **context: Any) -> str:
        rules = self._frame.rules
        base = {
            "n_players": rules.n_players,
            "endowment": rules.endowment,
            "multiplier": _num(rules.multiplier),
            "mpcr": _num(rules.marginal_per_capita_return),
            "max_words": MAX_CHAT_WORDS,
            "horizon_known": self._frame.horizon_known,
            "total_rounds": self._frame.total_rounds,
        }
        return self._env.get_template(template).render(**base, **context).strip()


def _said(claim: int | None) -> str:
    return "-" if claim is None else str(claim)
