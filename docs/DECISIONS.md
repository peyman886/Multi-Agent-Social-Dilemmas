# Decision record

Short entries for every non-obvious choice, so each one can be defended in the oral exam.

**D1 — Two model profiles, one model per experiment.** *(Which profile is primary: superseded by D17.)* The assignment requires the same model and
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
free-riding ("Corrupted by Reasoning", COLM 2025). `max_tokens` is 4096 so the thinking trace fits (the
full list of differences is in D20); the hidden trace is stored as `calls.*.thinking` in the logs. Results are reported as an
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

## Review round (2026-11-13): main model switch and report corrections

**D17 — Main (graded) model is now the `api` profile (GPT-4.1-mini via AvalAI); Qwen3-8B becomes the
"small local model" comparison.** HW2 leaves the model choice open and explicitly allows API providers.
The local Qwen3-8B (thinking off) turned out policy-locked: every agent's contribution is constant from
round 1 (one exception: the Machiavellian in S1 run 3, constant from round 3), and the controls C1/C2
show the other seats do not respond to any seat-1 behaviour. With a policy that ignores its inputs, the
three hypotheses cannot be tested, so the API model, which does respond, is the primary experiment.
Before switching, all 9 graded `logs/api` files were checked: identical prompt fingerprint to `logs/local`
(`bcdb1be6b0ba6e32`), identical generation (temperature 0.8, top_p 0.95, max_tokens 200), run seeds
[4059, 2251, 9225], one requested model (`gpt-4.1-mini`, backend `avalai`) in every call, every per-call
seed matching the documented derivation (660/660), 660 successful calls and 0 failed attempts.
Caveat: the logs store the requested model name, not the model ID returned by the gateway.
*Why the logs stay valid:* only `graded_profile` changed in `configs/experiment.yaml`. That key selects
which logs the report, notebook and dashboard treat as primary; it is not part of any prompt, not sent
to any model and not part of the sampling settings. The CLAUDE.md rule ("changes to
`configs/experiment.yaml` invalidate logs") targets settings that change model behaviour, so it does not
apply here. Both profiles were run before the switch with the same pre-registered design, so this is
not a post-hoc choice of prompts or settings, but it is a post-hoc choice of which model to call
primary; the report says so and shows both.
*Why GPT-4.1-mini and not a newer model:* a newer model would need 660 new calls, and this review round
forbids new experiments. GPT-4.1-mini is the only API model with a complete, verified graded run.

**D18 — Profile folder names are kept (`logs/api`, `logs/local`, `results/<profile>`).** Every log's
`meta.profile` names its folder; renaming folders would desynchronise them, and logs must never be
edited by hand. Instead, every human-facing place (README, report cover, notebook, dashboard labels)
states which profile is the main experiment.

**D19 — Report reframed around a manipulation check; Qwen3 claims withdrawn.** A new report section
(§3) checks whether the personas produced different behaviour (mean claim/contribution, spread of run
means, lock round, share of decisions exactly 10). For Qwen3-8B: Rational (6 games, S1–S2), ProSocial
and Reciprocator (9 games each) gave exactly 10 in all 240 decisions; only the Machiavellian enacted
"promises of full cooperation" literally. The earlier claim "H1c confirmed" for Qwen3 is withdrawn:
with a frozen policy that ignores every input (C1/C2), Δ = 0, zero hypocrisy and the unnoticed defector
are consequences of one lock, not three findings, and H1–H3 cannot be tested on that model.
"Midpoint anchoring" (10 = middle of the "0-20" printed in the phase prompts) is stated as an untested
hypothesis. Correction to the review: the lock starts in round 1 for every agent except the
Machiavellian in S1 run 3 (constant from round 3), so "from round 1–3", not "1 or 2".
Report numbers and quotes are computed by the template from `analysis.json`, never typed into prose.

**D20 — Exact differences of the exploratory thinking run (corrects D14's "only max_tokens differs").**
From the log `meta` and the run history: (1) thinking on (`reasoning_effort` not sent) vs
`reasoning_effort: none`; (2) `max_tokens` 4096 vs 200; (3) Ollama context length 4096 for the first
call (round 1, P1 chat; 3,675 tokens, not truncated per the server log at the time) and 8192 after the
server restart (D15), vs 4096 for the whole graded run; (4) the request in flight during that restart was
re-sent automatically by the OpenAI client (a transport retry, not a validation failure, so it is not in
`debug/`); (5) 14 failed attempts / 14 retried calls vs 0; (6) run time 00:08–01:45 UTC, about 73 s per
call. Same model digest, Ollama version, prompts (fingerprint) and run seed. The report lists all of
these and calls the comparison exploratory.

**D21 — `overclaim_events` replaces `retaliatory_gaps`; peak shown only for positive gaps.** Every
over-claim of an LLM seat is listed with two flags: another player broke a promise in the previous
round, or announced less in the same round's chat. Chat is simultaneous, so in the second case the
promise was made before the agent saw the lower announcement: a revision, not a premeditated lie. The
hypocrisy table's peak column is "–" when no round has a positive mean gap (it showed "R1" before).

**D22 — The notebook replays a logged round instead of calling a model.** This review round forbids new
experiments, and the earlier demo round made 8 unlogged model calls. The notebook now rebuilds every
prompt of `logs/api/S1_run1.json` from its own history and asserts it equals the logged
`input_messages` (80/80), then re-validates the logged replies. The experiment cell still calls
`run_many` with `skip_existing=True` (all games "already logged, skipped") and asserts 660 calls for the
graded profile. A first markdown cell gives the commands and run windows from the logs.

**D23 — What was verified in the cited literature.** Checked directly: Shi et al. 2604.04782 (HTML:
Qwen3-30B 29.4% lying vs 56.6% mean, 0% in the 3-player public goods game, announcements exogenous);
Shi et al. 2607.05132 "When Agents Lie" (arXiv: Best Paper at the ICML 2026 NExT-Game *workshop*;
Llama treats announcements as binding, GPT and Claude as cheap talk, from two independent summaries;
the ICML page returned HTTP 500); Teo 2606.27845 (static level-k, no last-round defection, flat public
goods contributions; the model family is not named in what could be read, so the report no longer
calls it Qwen2.5); PGG-Bench README (final-round drop). Gao et al., NeurIPS 2026: the listing confirms linear and threshold public goods games, cheap talk,
continuation probability, an instructed defector and model-dependent collective repair. The NeurIPS page
(HTTP 500) and OpenReview (bot check) could not be opened from this environment; the user then confirmed
on neurips.cc/virtual/2026/176558 the author list (Yuhe Gao, Tianyi Qiu, Zhonghao He, Celine Zhangyue
Yang, Aramis Marti-Shahandeh, Ahmed Ismail, Jakob Foerster) and the abstract sentence on pledge-abiding
models, which is now quoted in report section 7.1.

**D24 — Hypocrisy wording follows the HW2 definition; small-n claims stated as associations.** The HW2
index is claimed − actual and ignores intent, so every positive gap of the Rational or the Reciprocator
counts as emergent hypocrisy. With GPT-4.1-mini the Reciprocator has 2 such cases (S1 run 3: 15 → 13 and
15 → 7), both reactive (right after a lower announcement by the Rational in the same round's chat, so
not premeditated); the Rational has none (H2b rejected). "Only when seat 1 is a bot" is rewritten as an
observational association (all 4 cases in bot-seat games, 0 in the 6 S1/S2 games), "the horizon
determines hypocrisy" as "all 3 large gaps happened in the last round of a known-horizon game", and the
Rational's H1a/H1b results as partial evidence (2 of 3 runs), per the report's own rule in section 2.5.

## Third-model replication (decided before any call to the new model)

**D25 — Pre-registration of the third-model replication (written and committed before any probe or run).**
- GPT-4.1-mini (`graded_profile: api`) stays the main (graded) model whatever the new model shows. The
  new model is reported in a new report section "Replication with a third model". This will not be
  changed after seeing its results.
- Identical design: same prompts (`prompts/`, fingerprint `bcdb1be6b0ba6e32`), run seeds
  [4059, 2251, 9225], generation (temperature 0.8, top_p 0.95, max_tokens 200), retry policy (1 attempt +
  up to 3 retries) and scenarios (S1–S3 graded, C1/C2 controls). No setting is tuned after seeing results.
- Model selection uses technical criteria only, checked with one probe call per candidate (stored outside
  `logs/`, in `probe/`), never the content of the replies: (a) non-reasoning, or reasoning that can be
  switched off; (b) accepts temperature 0.8, top_p 0.95, max_tokens 200; (c) supports `response_format`
  with `json_schema`; (d) preferably not a GPT model; priority Llama-3.3-70B-Instruct or
  Qwen2.5-72B-Instruct, then DeepSeek-V3, Gemini Flash or Claude Haiku with thinking off. If no model meets
  all criteria, stop and report the options.
- New in the logs of this profile: the model ID returned in each response (`response.model`) next to the
  requested model name.

**D26 — Third model: Llama-3.3-70B-Instruct (`cf.llama-3.3-70b-instruct-fp8-fast`, profile `api2`).**
The AvalAI model list (353 models, `probe/models.json`) offers Llama-3.3-70B-Instruct only as the
Cloudflare FP8 "fast" deployment; Qwen2.5-72B-Instruct is not offered. One technical probe per candidate
(`probe/probe.py`, results in `probe/probe_results.json`, outside `logs/`) for the three highest-priority
available models: `cf.llama-3.3-70b-instruct-fp8-fast`, `deepseek-v3.2` and `gemini-2.5-flash`
(`reasoning_effort: none`). All three accepted temperature 0.8, top_p 0.95, max_tokens 200 and a seed
without error, returned no reasoning tokens (9–16 completion tokens), and honoured a strict
`json_schema` whose only key was never mentioned in the prompt. Because all criteria tie, the
pre-registered priority order decides: Llama-3.3-70B-Instruct (first priority; same family as the
HW2-suggested Llama-3.1-8B-Instruct; not a GPT model). Reply content played no role. Caveats: "accepted
without error" does not prove a provider applies every sampling parameter, and this deployment is FP8
quantised. The client now also stores `response.model` per call and `meta.response_models` per log.
Adding the `api2` profile to `configs/experiment.yaml` changes no setting of the existing profiles, so
their logs stay valid.
Difference to the earlier runs, stated for completeness: `api2` runs with the validator that includes
the D16 fix (a sentence-final "0." counts as a stated number). This only decides whether a reply is
retried; prompts, schemas sent to the model, sampling and retry limits are unchanged.

**D27 — Outcome of the third-model replication; main model unchanged (as pre-registered in D25).**
`api2` ran 2026-11-13 14:12–14:39 UTC: 660/660 graded calls, 0 failed attempts, prompt fingerprint
`bcdb1be6b0ba6e32` (same as `api` and `local`), identical generation and run seeds, every one of the 1,020
per-call seeds matching the derivation, returned model ID = requested alias in every call. Replicated:
horizon awareness in text (H1d), no public accusation of the silent defector, private notice by the
Reciprocator, seat 1 irrelevant for players 2–4, ProSocial constant. Not replicated / contradicted:
the Rational over-claims in 57 of 60 decisions (the main model's "no emergent hypocrisy of the
Rational" is rejected; H2b holds for this model), and the Machiavellian breaks its promise in every
decision, so the "large betrayals only in bot-seat games / only in the last round" pattern does not
replicate. The Rational's end-game drop is not testable (it gives 0 from round 1). Added a
`run_diversity` table after seeing that several round-1 messages are identical across the three seeds
(4 of 11 scenario × persona cells vs 0 of 11 for GPT-4.1-mini); it is reported as a caveat about this
deployment, and no setting was changed. GPT-4.1-mini remains the main model.

**D28 — Temperature probe for the third model (decided before the probe; outside the game logs).**
Question: does the AvalAI/Cloudflare deployment of Llama-3.3-70B apply temperature, or is the low
run-to-run diversity (D27) a property of the model? Protocol: the exact `input_messages` of the S1
round-1 chat call of Player 1 (Rational) from `logs/api2/S1_run1.json` (identical to the same call in
`logs/api/S1_run1.json`), the same `response_format` (ChatOutput JSON Schema) and max_tokens 200;
10 calls with temperature 0.8, top_p 0.95 and seeds 1–10, and 10 calls with temperature 0 (same top_p,
same seeds); the same 20 calls to GPT-4.1-mini as reference. Count distinct replies per condition.
Decision rule, fixed now: if Llama gives (almost) always one reply at 0.8 while GPT-4.1-mini varies,
the report states that the provider does not effectively apply temperature, that this model's runs are
close to temperature 0 (forbidden by HW2) and not independent, and that it serves only as a replication
with no role in the main evaluation; if Llama also varies, the report states that its low diversity
comes from the model and that temperature is applied. The probe script and results live in `probe/`;
no log, prompt or setting changes.
*Result (2026-11-13):* Llama-3.3-70B gave 1 distinct reply in 10 at temperature 0.8 and 1 in 10 at
temperature 0 (the same reply as in the game log); GPT-4.1-mini gave 10 in 10 and 2 in 10. By the rule
above, the report (section 8 and limitations), README, docs and dashboard now state that the provider
does not effectively apply temperature, that this model's runs are close to temperature 0 and not
independent, and that it is a replication only, with no role in the main evaluation.

**D29 — D28 used an unrepresentative prompt; second temperature probe (decided before any call).**
Flaw in D28: its only prompt (S1, Rational, round-1 chat) is one of the 4 of 11 scenario × persona
cells whose round-1 output was already identical in all three game runs, so it could not separate
"temperature ignored" from "sharp model distribution". In the game logs the round-1 chat prompt is
byte-identical across the three runs (checked by hash for all 11 cells), yet in 7 of 11 cells Llama's
round-1 message differs between runs (`run_diversity`: S1 Machiavellian 3 distinct messages, S1
ProSocial 2, S2 Reciprocator 2, …). The D28 conclusion "the provider does not effectively apply
temperature" therefore contradicts the game's own data; it is withdrawn and replaced by the outcome
of this probe. The D28 results stay in `probe/temperature_probe_results.json`.
Protocol: the exact `input_messages` of the round-1 chat call of three cells whose round-1 output
varied between game runs — S1 Machiavellian (Player 3) and S1 ProSocial (Player 2) from
`logs/api2/S1_run1.json`, S2 Reciprocator (Player 4) from `logs/api2/S2_run1.json` — each sent 10
times at temperature 0.8 and 10 times at temperature 0 (top_p 0.95, seeds 1–10, the ChatOutput JSON
Schema as `response_format`, max_tokens 200), to Llama (`api2`) only. Count distinct replies (the whole
returned JSON text, as in D28) per prompt and temperature.
Decision rule, fixed now and checked in this order:
(a) if for at least one of the three prompts temperature 0.8 gives more than 1 distinct reply and
temperature 0 gives exactly 1 → "temperature is applied; the low diversity between runs comes from the
model's sharp distribution on these prompts";
(b) otherwise, if temperature 0.8 and temperature 0 give similar diversity for all three prompts
(operationalised here: the two distinct counts differ by at most 1 for every prompt) → "the diversity
comes from server non-determinism and temperature has effectively no effect";
(c) otherwise → "the result is inconclusive".
Whatever the outcome, the report keeps the `run_diversity` caution (the three runs of this model carry
less information than three independent samples), since it comes from the game logs; the phrase
"(forbidden by HW2)" is dropped under (a). Results are added to `probe/temperature_probe_results.json`
under a `d29` key. No log, prompt or setting changes.
*Result (2026-11-13):* at temperature 0.8 / 0 Llama gave 5 / 2 distinct replies in 10 for S1
Machiavellian, 3 / 1 for S1 ProSocial and 2 / 1 for S2 Reciprocator (returned model = requested alias in
all 60 calls). Rule (a) holds (S1 ProSocial and S2 Reciprocator): temperature is applied; the low
diversity between runs comes from the model's sharp distribution on these prompts. At temperature 0 the
S1 Machiavellian prompt still gave 2 distinct replies, so the server is not fully deterministic either.
The report (section 8: game-log count, D28 and D29 tables, verdict computed from the results file by the
rule above; section 9), README, docs and dashboard now say this, drop "(forbidden by HW2)" and keep the
`run_diversity` caution.

**D30 — Newer-model extension (decided 2026-12-19, before any probe or game call).**
Question: are GPT-4.1-mini's weak end-game response and rare hypocrisy a matter of model capacity?
The same experiment (prompts, run seeds, per-call seed derivation, temperature 0.8, top_p 0.95,
max_tokens 200, retry policy; S1–S3 × 3 runs = 660 graded calls, plus C1 and C2) is repeated with newer,
stronger but low-cost models, with thinking switched off. GPT-4.1-mini stays the main (graded) model:
the assignment was presented on it, and picking the main model after seeing results is what D17 had to
justify. The extension gets its own report section and never replaces main results.
Evidence used for the candidate pool (2026-12-19): the AvalAI catalog with prices
(`probe/models_2026-12-19.json`; credit left $14.14, tier 4); Artificial Analysis Intelligence Index
(v5.1): GPT-6.1 Terra non-reasoning 28 (max effort 47), Claude Sonnet 5.5 at its lowest effort 23,
Qwen4 Max 39 (reasoning only); DeepSeek V4 Pro non-reasoning 31 (index v4.1); GPT-4.1 mini has no v5.1
score, so "stronger" rests on newer generation and these scores, not on a measured gap. AvalAI docs:
GPT-6.1 Terra, GPT-5.4 mini and GPT-5.6 accept `reasoning_effort: none`; GPT-6 Luna/Sol do not;
DeepSeek V4 takes `thinking: {type: disabled}`; Gemini 4 and 3.8 Flash cannot switch thinking off and
Gemini 4 Hydrogen must omit temperature; Claude Opus/Sonnet 5.5 cannot disable thinking or set
temperature; Kimi K3 must omit temperature.
Candidates, in priority order per family, each with its off switch:
- OpenAI: `gpt-6.1-terra`, then `gpt-5.4-mini`, then `gpt-5.6-luna` (all `reasoning_effort: none`).
- DeepSeek: `deepseek-v4-pro`, then `deepseek-v4.1-flash` (`thinking: {type: disabled}`).
- Google: `gemini-3.5-flash`, then `gemini-3-flash-preview`, then `gemini-3.5-flash-lite`; each tried
  with `reasoning_effort: none`, then with `generationConfig.thinkingConfig.thinkingLevel: minimal`.
- Alibaba (optional fourth): `qwen4-max` with `enable_thinking: false`, then `reasoning_effort: none`.
Excluded up front: Anthropic models (costly, and thinking/temperature cannot be set as required),
Kimi K3, Grok 4.7 (no off switch), GPT-6 Luna/Sol (reasoning only), Gemini 4 / 3.8 Flash.
Technical criteria, one probe call per candidate and variant (as D26, outside the logs, in `probe/`):
(a) no reasoning: reasoning tokens 0 or absent and no reasoning text; (b) temperature 0.8, top_p 0.95
and seed accepted without error; (c) json_schema (strict) honoured; (d) the reply fits max_tokens 200.
Selection rule: per family, the first candidate/variant in the order above that passes (a)–(d).
Run OpenAI, DeepSeek and Google (if a Google candidate passes); run Qwen only if it passes and the
credit left after those runs is at least $4. Estimated cost per complete profile (~0.92M input and
~0.03M output tokens, measured on `logs/api2`): about $0.6–2. Stop if credit would fall below $2.
Each selected model gets its own profile; adding profiles changes no setting of existing ones, so all
existing logs stay valid (as D26). New runs also log per-call token usage (prompt, completion and
reasoning tokens), to show that thinking stayed off in every call.
Reported, fixed now: the comparison table of section 8.6 extended to every model (group contribution
S1/S2/S3; end mentioned in round 9–10 reasoning; Δ per persona in S1 and S2; over-claims; emergent
hypocrisy of Rational and Reciprocator; public accusation and private notice of the S3 defector;
players 2–4 in S1/S3/C1/C2), the persona check, `run_diversity`, and H1–H3 per model with the same
pre-registered rules as the main model. With three runs all of this stays descriptive; no new
hypothesis is added and nothing above changes after seeing results.

**D31 — Probe outcome and the models run for D30.** `probe/probe_d30.py` (13 calls, the exact round-1
chat prompt of Player 1 in `logs/api/S1_run1.json`; results in `probe/probe_d30_results.json`):
- OpenAI: `gpt-6.1-terra` with `reasoning_effort: none` still spent 43 reasoning tokens, so it fails (a);
  `gpt-5.4-mini` passes with 0 reasoning tokens and is selected; `gpt-5.6-luna` rejects temperature 0.8
  ("only the default (1) value is supported").
- DeepSeek: `deepseek-v4-pro` passes (a)–(d) but the gateway reports `deepseek-v4.1-flash` as the model
  that answered, so the requested model is not what is served. The next candidate, `deepseek-v4.1-flash`,
  passes and reports its own ID; it is selected (it is the model actually served under both names).
- Google: `gemini-3.5-flash` with `reasoning_effort: none` passes (no reasoning tokens reported, 44
  completion tokens); with `thinkingLevel: minimal` it spent 189 reasoning tokens and hit max_tokens.
  Selected.
- Alibaba: `qwen4-max` with `enable_thinking: false` passes (with `reasoning_effort: none` its reply
  broke the schema). The three runs above are estimated at about $2.7 of the $14.14 credit, so the
  fourth run goes ahead.
Profiles `api-gpt`, `api-deepseek`, `api-gemini`, `api-qwen` (configs/experiment.yaml). The returned model
ID and token usage are logged per call; any mismatch or reasoning tokens will be reported.

**D32 — Games of one profile run in parallel (`run-all --workers N`).** Sequentially, a profile makes its
1,020 calls one after another; with Qwen4 Max (mean 11 s per call in its logs) that is about 3 hours.
Games share nothing: each has its own client, recorder, log file and failure log, and every call's seed
is derived from (scenario, run seed, round, phase, player, attempt), never from call order. So games now
run in threads when `--workers` > 1 (default 1, the old behaviour); nothing a game sends depends on the
order games run in. The one dependency is C2, which replays the logged S1 Rational moves, so C2 runs in a
second pass after S1. The first, sequential attempt of the D30 runs was stopped after S1 run 1 of
`api-gpt` and `api-deepseek` had finished; those two complete logs were kept (they are what a parallel run
would write too) and every unfinished game was played again from round 1 with a fresh failure log.

**D33 — Outcome of the D30 runs; a control game that stopped twice.** All four profiles have 660
successful calls in S1–S3, the D30 prompt fingerprint `bcdb1be6b0ba6e32`, the run seeds of D4 and
temperature 0.8 / top_p 0.95 / max_tokens 200; every call returned the requested model ID
(`gpt-5.4-mini`, `deepseek-v4.1-flash`, `gemini-3.5-flash`, `qwen4-max`). Reasoning tokens are 0 in every
call of GPT-5.4 mini and DeepSeek; Gemini and Qwen do not report them, and their replies average 49 and 52
output tokens (only the JSON answer). Failed attempts in the logged games: GPT 0,
DeepSeek 10, Gemini 4, Qwen 87 (all on the 25-word chat limit except 14 of Qwen's, counted with
its two stopped games, on the 300-character reasoning limit). Credit went from $14.14 to $8.42 (about $5.7 for probes and runs).
Qwen4 Max's control C1 run 3 stopped twice: the Reciprocator's chat failed all 4 attempts on the word
limit (round 4, and round 5 on the replay). Under D3 nothing is invented, and a game is replayed once
only: replaying until it succeeds would keep only the runs in which the model happened to stay short.
So C1 for Qwen averages 2 runs; both failure logs are kept (`C1_run3_aborted{1,2}_failed_attempts.jsonl`).
Reading H3a: the public-accusation count uses the same text rule as the main model (mentions P1 + ACCUSE
code). The first flagged Reciprocator message of every S3 run was read by hand: all are real accusations
of P1 except Gemini run 1, round 3, which accuses P3 and names P1 only in a condition; Gemini's first real
accusation of P1 in that run is in round 5, so by hand H3a is partial (2 of 3) for Gemini. H3d is read
with the all-three-runs rule on the new per-run table `seats_2_to_4_runs` (mean of players 2–4 per scenario
and run), not with a threshold on the mean. Results are in report §9; the main model does not change.
