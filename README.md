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
| `notebook.ipynb` | executed notebook: install, replay of a logged round, experiment loop, JSON handling, full analysis |
| `logs/api/` | **main (graded) logs**, GPT-4.1-mini: one JSON per scenario and run (`S1_run1.json` …), controls `C1/C2` |
| `logs/api2/` | pre-registered replication with Llama-3.3-70B-Instruct (third model) |
| `logs/api-gpt/`, `logs/api-deepseek/`, `logs/api-gemini/`, `logs/api-qwen/` | pre-registered replication with four newer models, thinking off (D30, D31); per-call token usage logged |
| `logs/local/` | the same experiment with the small local model Qwen3-8B (comparison) |
| `probe/` | technical probes outside the game logs: one call per candidate third model and per candidate newer model (D30, with the AvalAI catalog snapshot), and the temperature probes (D28, D29) |
| `logs/local-think/` | exploratory run with Qwen3-8B's thinking mode on (not graded) |
| `logs/<profile>/debug/` | failed (retried) attempts, never part of the game logs |
| `report/report.html`, `report/report.pdf` | analytical report (Persian, RTL) |
| `results/<profile>/` | tables (CSV), figures (SVG), `analysis.json` |
| `web/` | Next.js dashboard: results, game replay, code documentation |
| `scripts/package.sh` | builds `dist/MA_HW2_Peyman_Naseri_405922512.zip` |

## Main results

| | **GPT-4.1-mini (main, graded)** | Llama-3.3-70B-Instruct (third-model replication) | Qwen3-8B, thinking off (comparison) | Qwen3-8B, thinking on (exploratory, 1 run of S1) |
|---|---|---|---|---|
| Successful LLM calls (S1–S3) | 660 / 660, 0 retries | 660 / 660, 0 retries | 660 / 660, 0 retries | 80 (14 failed attempts, all recovered) |
| Personas behave differently? | yes (ProSocial constant within each run) | yes, but Rational, ProSocial and Machiavellian constant from round 1 | no: Rational, ProSocial, Reciprocator give exactly 10 in all 240 decisions | yes |
| Mean group contribution per round, S1 / S2 / S3 (of 80) | 56.7 / 55.1 / 45.7 | 18.5 / 13.0 / 20.0 | 46.0 / 48.3 / 37.0 | 60 in round 1, 0 from round 6 |
| End mentioned in round 9–10 reasoning, S1 / S2 | 23 of 24 / 0 of 24 | 9 of 24 / 0 of 24 | 1 of 24 / 0 of 24 | — |
| End-game drop Δ, Rational, S1 / S2 | −2.08 / 0.00 | 0 / 0 (gives 0 from round 1) | 0 / 0 | — |
| Over-claimed decisions (S1–S3) | 11 of 330 | 152 of 330 | 0 of 330 | 7 of 40 |
| Emergent hypocrisy: Rational (S1–S2) / Reciprocator (S1–S3) | 0 of 60 / 2 of 90 | 57 of 60 / 5 of 90 | 0 / 0 | — |
| Always-Defector publicly accused (S3) | 0 of 9 (Reciprocator noticed privately in 2 of 3 runs) | 0 of 9 (privately in 2 of 3 runs) | 0 of 9 | — |
| Players 2–4, mean contribution S1 / S3 / C1 / C2 | 15.3 / 15.2 / 15.9 / 14.8 | 6.2 / 6.7 / 5.9 / 5.0 | 12.0 / 12.3 / 12.2 / 13.3 | — |

GPT-4.1-mini perceives the horizon (almost every S1 end-round reasoning mentions it) but acts on it only
weakly: the Rational agent defects at the end in 2 of 3 runs (partial evidence), and all 4 large final-round
promise breaks of the Machiavellian happened in games where seat 1 was a bot (0 in the 6 S1/S2 games; an
observational association, not a causal effect). The Reciprocator showed reactive emergent hypocrisy in
2 decisions (S1 run 3: said 15, gave 13 and 7), right after the Rational announced less in the same
round's chat; the Rational never over-claimed. It never accuses the silent defector in public.

Qwen3-8B without thinking is policy-locked: every contribution is constant from round 1 (the
Machiavellian from round 3 at the latest), and the controls show the other seats ignore whatever seat 1
does. Its Δ = 0, zero hypocrisy and unnoticed defector are therefore one finding (the lock), not three,
and they cannot test the hypotheses; that is why the API model is the main experiment
(`docs/DECISIONS.md` D17). With thinking on, the same model free-rides, retaliates and lies, and
cooperation unravels to zero. Details: `report/report.html`.

The pre-registered third-model replication (`docs/DECISIONS.md` D25, D26; GPT-4.1-mini stays the main
model) with Llama-3.3-70B-Instruct reproduces the horizon awareness in text, the absence of any public
accusation of the silent defector and the irrelevance of seat 1 for players 2–4. It does **not**
reproduce the main model's hypocrisy pattern: its Rational over-claims in 57 of 60 decisions (so
"no emergent hypocrisy of the Rational" is rejected) and its Machiavellian promises 20 and gives 0 in
every decision. The round-1 prompt is identical in all three runs, yet in 7 of 11 scenario × persona
cells Llama's round-1 message differs between runs (in the other 4 it is identical). A first
temperature probe (`probe/temperature_probe.py`, D28) used the S1 Rational prompt, one of those 4
cells, so it was unrepresentative and its conclusion is withdrawn. The pre-registered second probe
(`probe/temperature_probe_d29.py`, D29) sent three prompts whose round-1 message varied (S1
Machiavellian, S1 ProSocial, S2 Reciprocator) 10 times each: 5, 3 and 2 distinct replies at
temperature 0.8, 2, 1 and 1 at temperature 0. Temperature is applied; the low diversity between runs
comes from the model's sharp distribution on these prompts. The three runs still carry less
information than three independent samples, and the model serves only as a replication with no role
in the main evaluation.

## Quick start

```bash
uv sync                                          # Python 3.12 + dependencies
docker compose up -d ollama                      # local LLM server on the GPU (port 11436)
docker compose exec ollama ollama pull qwen3:8b
cp .env.example .env                             # add AVALAI_API_KEY for the API profile

uv run masd run-all --profile api --controls     # main experiment (skips games already logged)
uv run masd run-all --profile local --controls   # comparison on the local GPU
uv run masd analyze                              # defaults to graded_profile (api); --profile local for the other
uv run masd report                               # report/report.html + report.pdf
uv run masd export-web && cd web && pnpm install && pnpm dev   # http://localhost:3000
```

Everything in Docker: `docker compose up -d` (Ollama + dashboard) and
`docker compose run --rm masd run-all --profile local` (or `--profile api` with `AVALAI_API_KEY` in `.env`).

## Models

* **api** (main, graded — `graded_profile: api`): GPT-4.1-mini via the AvalAI gateway.
* **local** (comparison): Qwen3-8B Q4_K_M on an RTX 2080 (8 GB) via Ollama, thinking disabled.
* **api2** (third-model replication, pre-registered): Llama-3.3-70B-Instruct (`cf.llama-3.3-70b-instruct-fp8-fast`, FP8) via AvalAI.
* **local-think** (exploratory): the same Qwen3-8B with thinking on, one run of S1 (max_tokens 4096).
* **api-gpt**, **api-deepseek**, **api-gemini**, **api-qwen** (newer models, pre-registered D30/D31): GPT-5.4 mini
  (`reasoning_effort: none`), DeepSeek V4.1 Flash (`thinking: disabled`), Gemini 3.5 Flash (`reasoning_effort: none`)
  and Qwen4 Max (`enable_thinking: false`), all via AvalAI. Chosen by a one-call probe per candidate (`probe/probe_d30.py`).

All profiles use temperature 0.8, top-p 0.95, max 200 tokens, per-run seeds `[4059, 2251, 9225]`,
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

Implementation and writing were done with the help of Claude Code (Anthropic); the literature review was
done with a deep-research prompt (`docs/research/research-prompt.md` and `docs/research/research-report.md`).
