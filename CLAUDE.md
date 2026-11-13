# Working agreement for AI assistants

Read before changing anything:
1. `docs/assignment/HW2.md` — the assignment (source of truth for every rule and constraint).
2. `docs/ROADMAP.md` — phases, checklist and progress log (update it when a step finishes).
3. `docs/DECISIONS.md` — append a short entry for every non-obvious decision.

Rules:
- Python: `uv run ...` only. Gates: `uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest`.
- Web in `web/` with pnpm (Next.js). Data for the dashboard comes from `uv run masd export-web`.
- Hyper-parameters live in `configs/`, prompts in `prompts/`. Never hard-code them.
- Any change to `prompts/` or `configs/experiment.yaml` invalidates existing logs: re-run the experiment.
- The rules prompt must stay neutral (no persona, strategy or player type). No persona may mention the end of the game.
- Never write to `logs/<profile>/*.json` by hand. Failed attempts belong in `logs/<profile>/debug/` only.
- Keep it simple: add an abstraction only when a second implementation exists.
- Do not commit `.env`.
