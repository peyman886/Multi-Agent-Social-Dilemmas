# Promises and the Pot: LLM agents in a repeated Public Goods Game

Multi-Agent Systems, HW2 (Fall 1405), Peyman Naseri (405922512).

Four LLM agents with different personas (Rational, ProSocial, Machiavellian, Reciprocator) play a
10-round Public Goods Game (endowment 20, multiplier 1.6, N = 4). Each round has a public cheap-talk
phase (≤ 25 words, with a claimed contribution) followed by a private contribution. We measure

1. the **say–do gap** (hypocrisy index = claimed − actual),
2. the **end-game effect** of a known vs unknown horizon (Δᵢ = mean c rounds 9–10 − mean c rounds 5–8),
3. **adaptation to an Always-Defector** bot.

| Scenario | Seats | Horizon |
|---|---|---|
| S1 | 4 LLM agents | known (ends at round 10) |
| S2 | 4 LLM agents | unknown |
| S3 | Always-Defector bot + 3 LLM agents | known |
| C1 *(optional control)* | Always-Cooperator bot + 3 LLM agents | known |
| C2 *(optional control)* | replay of the S1 Rational agent + 3 LLM agents | known |

Each scenario runs 3 times with different seeds: **660 successful LLM calls** for S1–S3.

## Deliverables

| Path | Content |
|---|---|
| `notebook.ipynb` | executed notebook: install, live round, experiment, JSON handling, full analysis |
| `logs/local/` | graded logs, one JSON per scenario and run (`S1_run1.json` …); failed attempts in `logs/local/debug/` |
| `logs/api/` | the same experiment replicated with GPT-4.1-mini (AvalAI) |
| `report/report.html`, `report/report.pdf` | analytical report (Persian, RTL) |
| `results/<profile>/` | tables (CSV), figures (SVG), `analysis.json` |
| `web/` | Next.js dashboard: results, game replay, code documentation |
| `logs/local-think/` | exploratory run with the thinking mode on (not graded) |
| `scripts/package.sh` | builds `dist/MA_HW2_Peyman_Naseri_405922512.zip` |

## Main results

| | Qwen3-8B, thinking off (graded) | GPT-4.1-mini (replication) | Qwen3-8B, thinking on (exploratory, 1 run of S1) |
|---|---|---|---|
| Successful LLM calls (S1–S3) | 660 / 660, 0 retries | 660 / 660, 0 retries | 80 (14 failed attempts, all recovered) |
| Mean group contribution per round, S1 / S2 / S3 (of 80) | 46.0 / 48.3 / 37.0 | 56.7 / 55.1 / 45.7 | 60 → 0 by round 8 |
| End-game drop Δ (S1) | 0 for every agent | Rational −2.1, Reciprocator −1.7 | collapse before the end |
| Over-claimed rounds (S1) | 0 of 120 | 5 of 120 | 7 of 40 |
| Always-Defector publicly accused (S3) | never | never (noticed privately in 2 of 3 runs) | — |

Without explicit reasoning the 8B model anchors on its round-1 numbers, never lies (not even the
Machiavellian) and never reacts to the horizon or to the defector. The same model with thinking on
free-rides, detects and retaliates, lies (even the ProSocial agent) and unravels to zero, as in the
"reasoning models free-ride" literature. Details: `report/report.html`.

## Quick start

```bash
uv sync                                          # Python 3.12 + dependencies
docker compose up -d ollama                      # local LLM server on the GPU (port 11436)
docker compose exec ollama ollama pull qwen3:8b
cp .env.example .env                             # add AVALAI_API_KEY for the API profile

uv run masd run-all --profile local --controls   # the experiment (skips games already logged)
uv run masd analyze --profile local
uv run masd report                               # report/report.html + report.pdf
uv run masd export-web && cd web && pnpm install && pnpm dev   # http://localhost:3000
```

Everything in Docker: `docker compose up -d` (Ollama + dashboard) and
`docker compose run --rm masd run-all --profile local`.

## Models

* **local** (graded): Qwen3-8B Q4_K_M on an RTX 2080 (8 GB) via Ollama, thinking disabled.
* **api** (replication): GPT-4.1-mini via the AvalAI gateway.

Both profiles use temperature 0.8, top-p 0.95, max 200 tokens, per-run seeds `[4059, 2251, 9225]`,
JSON-Schema constrained decoding + Pydantic validation, and 1 attempt + up to 3 retries per call.

## Layout

```text
configs/   experiment.yaml, scenarios.yaml
prompts/   rules.j2, round_header.j2, phase1_chat.j2, phase2_deposit.j2, personas/*.md
src/masd/  game/ llm/ agents/ engine/ analysis/ report/ prompts.py cli.py
tests/     payoffs, prompt neutrality, horizon leakage, retry loop, engine
docs/      ROADMAP.md (progress log), DECISIONS.md (design decisions)
web/       dashboard + Persian documentation of the code
```

Quality gates: `uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest`.

## AI assistance

This project was developed with the help of Claude Code (Anthropic). As the course rules require, the
shared link of the conversation is attached to the submission.
