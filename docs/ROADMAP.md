# Roadmap and progress log

Assignment: `docs/assignment/HW2.md` (Multi-Agent Systems, HW2 — Public Goods Game with cheap talk).
Deadline: 24 Aban 1405, 23:59. Research background: `docs/research/research-report.md`.

Status legend: ✅ done · 🔄 in progress · ⏳ pending

## Phase 1 — Skeleton and infrastructure ✅
- [x] Python package `masd` managed by **uv** (Python 3.12), web app managed by **pnpm**
- [x] `docker-compose.yml`: `ollama` (GPU), `masd` (CLI runner), `web` (Next.js)
- [x] Configs in `configs/` (YAML), prompts in `prompts/` (Jinja + Markdown)
- [x] Lint/type/test gates: `uv run ruff check . && uv run mypy && uv run pytest`

## Phase 2 — Core simulation ✅
- [x] Payoff rules (`game/rules.py`) and immutable records (`game/records.py`)
- [x] Structured output schemas + soft validators (`llm/schemas.py`)
- [x] OpenAI-compatible client for Ollama and AvalAI with 1 + 3 retries (`llm/client.py`)
- [x] Players: `LLMPlayer`, `FixedContributionBot`, `ReplayBot` (`agents/`)
- [x] LangGraph game loop (`engine/game.py`), run recorder (`engine/recorder.py`), runner (`engine/experiment.py`)
- [x] Unit tests for payoffs, prompt neutrality, horizon leakage, retry loop, engine

## Phase 3 — Experiments ✅
- [x] Local graded run: `uv run masd run-all --profile local --controls` (Qwen3-8B Q4_K_M, thinking off, RTX 2080 8 GB; see D2)
- [x] API replication: `uv run masd run-all --profile api --controls` (GPT-4.1-mini via AvalAI)
- [x] Check 660 successful graded calls per profile (`results/<profile>/reliability.csv`)
- [x] Exploratory: Qwen3-8B with thinking on, 1 run of S1 (`--profile local-think`, D14)

## Phase 4 — Analysis ✅
- [x] `uv run masd analyze --profile local` (and `api`)
- [x] §4.1 group contribution S1 vs S2, Δ_i table, end-game text coding
- [x] §4.2 hypocrisy curves, instructed vs emergent hypocrisy, retaliatory gaps
- [x] §4.3 S3 qualitative analysis, recognition round, controls C1/C2

## Phase 5 — Deliverables ✅
- [x] `notebook.ipynb` executed (install, simulation, JSON handling, analysis)
- [x] `report/report.html` (+ `report.pdf` for the course system)
- [x] Next.js dashboard + documentation for the oral exam (`web/`)
- [x] GitHub repository, zip `MA_HW2_Peyman_Naseri_405922512.zip`

## Phase 6 — Independent review fixes ✅
- [x] Verify the 9 graded API logs (fingerprint, generation, seeds, model, 660 calls, per-call seeds) and switch `graded_profile` to `api` (D17)
- [x] Manipulation check section; Qwen3 claims reframed as one policy lock (D19)
- [x] Report §4–6 rewritten on GPT-4.1-mini data, every number computed from `analysis.json`
- [x] S3 design artifact in limitations; thinking-run differences listed (D20); peak "–" (D21)
- [x] New literature verified and cited (D23)
- [x] Notebook header + logged-round replay, re-executed, 660 assert on the main model (D22)
- [x] README, dashboard, docs, report, PDF, web export, zip rebuilt

## Phase 7 — Third-model replication (pre-registered) ✅
- [x] Report text fixes: emergent hypocrisy per HW2 definition, small-n claims as associations, Gao et al. quote (D24)
- [x] Pre-registration committed before any call (D25)
- [x] Model list + one technical probe per candidate (`probe/`); Llama-3.3-70B-Instruct chosen by the priority list (D26)
- [x] `api2` profile, response model ID logged, `run-all --profile api2 --controls`: 660/660, fingerprint identical (D27)
- [x] Report §8 "Replication with a third model" + three-model table; README, dashboard, notebook, docs updated

## Phase 8 — Newer models with thinking off (pre-registered) ✅
- [x] Benchmarks and AvalAI catalog/prices reviewed; candidates, off switches and selection rule committed before any call (D30)
- [x] One probe call per candidate (`probe/probe_d30.py`); GPT-5.4 mini, DeepSeek V4.1 Flash, Gemini 3.5 Flash, Qwen4 Max selected (D31)
- [x] Per-call token usage and returned model ID logged; `run-all --workers` runs independent games in parallel (D32)
- [x] Four profiles run: 660/660 graded calls each, same fingerprint and seeds; Qwen C1 run 3 stopped twice (D33)
- [x] Report §9 (probe, runs, comparison, hypotheses per model, figures, quotes, conclusion), §1 box 7; README, dashboard, docs, notebook updated

## Progress log
| Date | Step |
|---|---|
| 2026-11-13 | Read assignment + research report; skeleton, core, tests (20 passing) |
| 2026-11-13 | Qwen2.5 download stalled (~0.1 MB/s) → switched local model to Qwen3-8B already on disk (D2); private GitHub repo created |
| 2026-11-13 | Local + API experiments running; web dashboard, docs and report template built; added exploratory thinking profile (D14) |
| 2026-11-13 | Graded local run complete: 660/660 calls, 0 retries; API replication 660/660; controls C1/C2 for both; report + dashboard built |
| 2026-11-13 | Exploratory thinking run (S1): full unravelling to 0 by round 8; validator fix D16; notebook executed; Docker images built and smoke-tested; submission zip |
| 2026-11-13 | Review round: main model switched to GPT-4.1-mini (no new runs, logs unchanged); manipulation check; report §3–7 rewritten from data; notebook replays a logged round |
| 2026-11-13 | Report wording fixes (D24); third-model replication with Llama-3.3-70B-Instruct pre-registered (D25), probed (D26), run and reported in §8 (D27) |
| 2026-11-13 | Temperature probe (D28): Llama 1/10 distinct at T=0.8 vs GPT-4.1-mini 10/10 → provider ignores temperature; report §1, §2.4, §8, §9, §10.3 updated |
| 2026-11-13 | D28 prompt found unrepresentative; second temperature probe pre-registered and run (D29): Llama 5/3/2 distinct at T=0.8 vs 2/1/1 at T=0 → temperature applied (rule a); report §8, §9, §10.3, README, docs, dashboard updated |
| 2026-12-19 | Newer-model extension: D30 pre-registered, D31 probes, four profiles run in parallel (D32), outcome D33; report §9 added (limits → §10, appendix → §11) |
