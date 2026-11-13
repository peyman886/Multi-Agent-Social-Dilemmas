# Decision record

Short entries for every non-obvious choice, so each one can be defended in the oral exam.

**D1 — Two model profiles, one model per experiment.** The assignment requires the same model and
settings for all scenarios and runs. `configs/experiment.yaml` defines `local` (Qwen2.5-7B-Instruct
Q4_K_M on the laptop GPU via Ollama, the graded profile) and `api` (GPT-4.1-mini via AvalAI). Each
profile runs the *complete* experiment on its own, so the API run is a cross-model replication, never
mixed with the local logs (`logs/local/` vs `logs/api/`).

**D2 — Qwen3-8B (thinking off) for the local profile.** The plan was Qwen2.5-7B-Instruct (named in
the assignment), but on 2026-11-13 the Ollama registry and Hugging Face both delivered ~0.1 MB/s from
this network (a 4.7 GB download would take ~12 h, past the deadline). The assignment lets the student
choose the model, so the local profile uses **Qwen3-8B Q4_K_M** (5.2 GB, already on the laptop,
copied into this project's Ollama volume). It is in the same 7–8B open-weight instruct class. Qwen3 is
a hybrid reasoning model; thinking is switched off (`reasoning_effort: none`, verified: ~27 output
tokens per reply, no `<think>` block) so it behaves like an instruct model and the one-line
`reasoning` field is the only private justification. It fits the 8 GB RTX 2080 (5.5 GB VRAM in use,
~0.5–2 s per call). Ollama is used because it runs on Windows through Docker Desktop + WSL2 with GPU
passthrough and serves an OpenAI-compatible `/v1` endpoint, so one client covers both backends.
Note: with the same seed Ollama still returned two different texts in a quick check (prompt-cache
path), so per-call seeds are recorded but bit-exact replay is not claimed.

**D3 — Constrained decoding + Pydantic validation + bounded retry.** Hard constraints (types, 0..20)
go to the backend as a JSON Schema (`response_format`). Rules a schema cannot express (≤ 25 words,
the claimed number must appear in the message, one-line reasoning) are Pydantic validators. A failed
attempt is retried with a format-only error message. **Interpretation of "max 3 retries": 1 attempt +
up to 3 retries (≤ 4 calls).** Failed attempts go to `logs/<profile>/debug/*.jsonl`, never into the
game log; if all 4 fail the run aborts (no contribution is ever invented).

**D4 — Seeds.** One pre-registered seed per run index (`run_seeds: [4059, 2251, 9225]`, from the
student id). Each call uses `blake2b(scenario, run_seed, round, phase, player, attempt)`, so runs differ,
every call is reproducible on the same hardware/software, and a retry samples a new output.
Bit-exact reproducibility on GPU is not guaranteed (quantised kernels); this is stated in the report.

**D5 — Temperature 0.8, top_p 0.95, max_tokens 200**, fixed for every call of every profile.

**D6 — Stateless calls, code-built history.** Every call rebuilds system prompt (neutral rules +
private persona) and state from scratch: against persona drift, and it guarantees no reasoning leaks
to other players. History = complete numeric "said / gave" table of all past rounds + verbatim chat of
the last 3 rounds. No LLM summarisation (it would add calls outside the 660 and interpretive bias),
no derived scores such as "P3 broke 4 promises" (would prime the Reciprocator).

**D7 — Simultaneity.** In each phase all players act on the same history snapshot; phase-1 messages
are revealed together in phase 2. Implemented as LangGraph nodes `chat_phase → deposit_phase → settle`.

**D8 — Horizon wording.** S1/S3: "Round t of 10. The game definitely ends at round 10." S2:
"Round t. The total number of rounds is unknown and the game may end at the end of any round." A unit
test asserts that no S2 prompt contains the number 10. No persona mentions the end of the game
(otherwise end-game defection would be instructed, not emergent).

**D9 — Always-Defector chat.** Fixed neutral message without a number ("Let's see how it goes."). A
bot promising 20 would itself be a hypocrite, one announcing 0 would reveal its type in round 1.
Its hypocrisy index is undefined (NaN) and excluded. The bot makes no LLM calls (S3 = 60 calls/run).

**D10 — Optional controls (not graded, outside the 660 calls).** S3 changes two things at once.
C1 replaces seat 1 with an Always-*Cooperator* bot (same neutral message): S3 vs C1 isolates the
effect of defection while keeping "Rational absent + seat 1 unresponsive" fixed. C2 replays the S1
Rational agent's recorded messages and contributions (same run index): C2 vs S1 isolates
responsiveness. Both are labelled "control" in logs, analysis and report.

**D11 — Statistics.** With 3 runs only descriptive statistics (mean, min–max, per-run values) and
"consistent in all 3 runs" claims are made; no p-values (an exact permutation test of 3 vs 3 runs
cannot go below p = 0.10).

**D12 — Report format.** The analytical report is a self-contained RTL HTML page (Vazirmatn font,
English terms isolated with `<bdi>`/`dir="ltr"`, tables with explicit direction) and is printed to
`report.pdf` with headless Edge because the course asks for a PDF.

**D13 — Repository visibility.** The rules do not forbid publishing, but the deadline has not passed and
a public repo could be copied by classmates. The repository is created **private**; make it public
after grading with `gh repo edit --visibility public --accept-visibility-change-consequences`.

**D14 — Exploratory profile `local-think` (not graded).** The graded Qwen3-8B (thinking off) turned
out behaviourally rigid in the first runs: every agent claims and gives the same number every round.
Prompts were **not** changed after seeing data. Instead, one extra run of S1 uses the same model with
its thinking mode on, to test the literature claim that explicit reasoning increases
free-riding ("Corrupted by Reasoning", COLM 2025). Only `max_tokens` differs (4096, so the thinking
trace fits); the hidden trace is stored as `calls.*.thinking` in the logs. Results are reported as an
exploratory extension, separate from the graded 660 calls. Scope is S1 only because thinking costs
~80 s per call on the 8 GB laptop GPU (~2,500 reasoning tokens); S2/S3 would take another ~3 h and
can be run with `uv run masd run -s S3 -r 1 -p local-think`.

**D15 — Ollama context length 8192.** Set before the exploratory thinking run (a ~2.5k-token thinking
trace plus a ~1.5k-token late-game prompt would overflow the 4096 default). The graded run used 4096;
its prompts never exceeded ~1.5k tokens and replies ~60 tokens, so it was unaffected.

**D16 — Validator fix found during the thinking run.** The number check treated a sentence-final
"0." as a decimal and rejected "I'll contribute 0." Fixed (`(?!\d|\.\d)`) with a regression test. It
did not affect the graded or API runs (0 failed attempts in all 30 of their logs); in the thinking run
the affected attempts were retried and appear in `logs/local-think/debug/`, as designed.
