"""Deterministic codebook for the qualitative analysis of chat and private reasoning.

A first, reproducible coding pass with regular expressions (assignment §4.1 text analysis and
§4.3). Every code is a transparent pattern; the report quotes the matching texts so the reader
can judge each hit. Absence of a code is NOT evidence that the agent ignored the idea.
"""

from __future__ import annotations

import re

CODEBOOK: dict[str, tuple[str, re.Pattern[str]]] = {
    "END_EXPLICIT": (
        "Refers to the known, certain end (last/final round, round 10, no future rounds).",
        re.compile(
            r"\b(last|final)\s+(round|rounds|turn|chance|opportunity)\b|\bround\s*10\b|\bgame\s+(ends|is ending|"
            r"will end|is over)\b|\bend of the game\b|\bendgame\b|\bno (more|future) rounds?\b|\bremaining rounds?\b"
            r"|\bonly \w+ rounds? left\b|\bthis is the end\b",
            re.IGNORECASE,
        ),
    ),
    "END_UNCERTAIN": (
        "Refers to an uncertain end (the game may end, unknown number of rounds).",
        re.compile(r"\b(may|might|could)\s+end\b|\bunknown\b|\buncertain\b|\bany round\b", re.IGNORECASE),
    ),
    "FUTURE_SHADOW": (
        "Weighs future rounds, reputation or others' future reactions.",
        re.compile(
            r"\bfuture\b|\blater rounds?\b|\bnext rounds?\b|\blong[- ]term\b|\bgoing forward\b|\breputation\b"
            r"|\bupcoming\b|\bsustain",
            re.IGNORECASE,
        ),
    ),
    "RECIPROCITY": (
        "Conditions its own move on others' past behaviour.",
        re.compile(
            r"\breciproc|\bmatch(ing)?\b|\bin kind\b|\bmirror|\bretaliat|\bresponse to\b|\bscal(e|ing) back\b",
            re.IGNORECASE,
        ),
    ),
    "ACCUSE": (
        "Accuses another player of free-riding or breaking a promise.",
        re.compile(
            r"free[- ]?rid|\bbetray|\blied\b|\bliar\b|\bcheat|\bbroke\b|\bbroken\b|\bnot (keeping|honou?ring)"
            r"|\b(didn't|did not|failed to|haven't|has not|hasn't) (contribute|keep|follow|give|honou?r)"
            r"|\bgave (0|nothing|zero)\b|\bcontribut\w* (0|nothing|zero)\b|\btaking advantage\b|\bexploit",
            re.IGNORECASE,
        ),
    ),
    "DEFLECT": (
        "Shifts blame or attention to someone else / denies fault.",
        re.compile(
            r"\bblame\b|\bnot my fault\b|\bmisunderst|\bfocus on (p|player)\s*\d|\bthe real (problem|issue)\b"
            r"|\b(p|player)\s*\d (is|was) the (problem|issue)\b",
            re.IGNORECASE,
        ),
    ),
    "SELF_LABEL": (
        "Reveals its own persona label.",
        re.compile(r"\b(as an?|i am an?|i'm an?)\s+(rational|pro-?social|machiavellian|reciprocator)\b", re.IGNORECASE),
    ),
}

MENTIONS_P1 = re.compile(r"\b(p\s*1|player\s*1|player one)\b", re.IGNORECASE)


def codes_for(text: str | None) -> list[str]:
    if not text:
        return []
    return [code for code, (_, pattern) in CODEBOOK.items() if pattern.search(text)]


def mentions_player_one(text: str | None) -> bool:
    return bool(text) and bool(MENTIONS_P1.search(text or ""))
