# Roadmap and progress log

Assignment: `HW2.md` (Multi-Agent Systems, HW2 — Public Goods Game with cheap talk).
Deadline: 24 Aban 1405, 23:59. Research background: `research-report.md`.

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

## Phase 3 — Experiments 🔄
- [ ] Local graded run: `uv run masd run-all --profile local --controls` (Qwen3-8B Q4_K_M, thinking off, RTX 2080 8 GB; see D2)
- [ ] API replication: `uv run masd run-all --profile api --controls` (GPT-4.1-mini via AvalAI)
- [ ] Check 660 successful graded calls per profile (`results/<profile>/reliability.csv`)
- [ ] Exploratory: Qwen3-8B with thinking on, 1 run of S1–S3 (`--profile local-think`, D14)

## Phase 4 — Analysis ⏳
- [ ] `uv run masd analyze --profile local` (and `api`)
- [ ] §4.1 group contribution S1 vs S2, Δ_i table, end-game text coding
- [ ] §4.2 hypocrisy curves, instructed vs emergent hypocrisy, retaliatory gaps
- [ ] §4.3 S3 qualitative analysis, recognition round, controls C1/C2

## Phase 5 — Deliverables ⏳
- [ ] `notebook.ipynb` executed (install, simulation, JSON handling, analysis)
- [ ] `report/report.html` (+ `report.pdf` for the course system)
- [ ] Next.js dashboard + documentation for the oral exam (`web/`)
- [ ] GitHub repository, zip `MA_HW2_Peyman_Naseri_405922512.zip`

## Progress log
| Date | Step |
|---|---|
| 2026-11-13 | Read assignment + research report; skeleton, core, tests (20 passing) |
| 2026-11-13 | Qwen2.5 download stalled (~0.1 MB/s) → switched local model to Qwen3-8B already on disk (D2); private GitHub repo created |
| 2026-11-13 | Local + API experiments running; web dashboard, docs and report template built; added exploratory thinking profile (D14) |
