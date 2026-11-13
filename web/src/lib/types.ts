// Shapes of the files written by `uv run masd export-web` (see src/masd/analysis/pipeline.py).

export type Band = { scenario: string; round: number; mean: number; min: number; max: number };
export type PlayerBand = Band & { player: number; persona: string };

export type DeltaRow = {
  scenario: string;
  player: number;
  persona: string;
  mid_mean: number;
  end_mean: number;
  delta: number;
  delta_min: number;
  delta_max: number;
  [run: `delta_run${number}`]: number;
};

export type HypocrisySummary = {
  scenario: string;
  player: number;
  persona: string;
  mean_gap: number;
  max_gap: number;
  overclaim_rounds: number;
  rounds: number;
  mean_claim: number;
  mean_contribution: number;
  gap_early?: number;
  gap_mid?: number;
  gap_end?: number;
  peak_round: number | null;
};

export type Recognition = {
  run: number;
  player: number;
  persona: string;
  first_mention_round: number | null;
  first_public_accusation_round: number | null;
  public_accusations: number;
  round1: number;
  rounds2_4_mean: number;
  rounds5_8_mean: number;
  rounds9_10_mean: number;
};

export type EndgameMentions = {
  scenario: string;
  player: number;
  persona: string;
  units: number;
  end_explicit: number;
  end_uncertain: number;
  future_shadow: number;
};

export type Reliability = {
  log: string;
  scenario: string;
  run: number;
  run_seed: number;
  graded: boolean;
  successful_llm_calls: number;
  expected_llm_calls: number;
  failed_attempts: number;
  calls_needing_retry: number;
};

export type TextRow = {
  scenario: string;
  run: number;
  round: number;
  player: number;
  persona: string;
  claimed: number | null;
  contribution: number;
  chat_message: string;
  reasoning: string;
  chat_codes: string[];
  reasoning_codes: string[];
};

export type Analysis = {
  profile: string;
  model_label: string;
  llm: Record<string, string>;
  generation: { temperature: number; top_p: number; max_tokens: number };
  max_retries: number;
  scenarios: string[];
  codebook: Record<string, string>;
  tables: {
    group_contribution: Band[];
    contribution_by_round: PlayerBand[];
    endgame_delta: DeltaRow[];
    hypocrisy_by_round: PlayerBand[];
    hypocrisy_summary: HypocrisySummary[];
    endgame_mentions: EndgameMentions[];
    seats_2_to_4: Band[];
    earnings: PlayerBand[];
    reliability: Reliability[];
    defector_recognition?: Recognition[];
    persona_check?: PersonaCheck[];
  };
  texts: TextRow[];
};

export type DataIndex = Record<string, { model_label: string; scenarios: string[]; runs: string[]; graded?: boolean }>;

export type PersonaCheck = {
  persona: string;
  decisions: number;
  mean_claim: number;
  mean_contribution: number;
  distinct_amounts: number;
  share_exactly_10: number;
  games: number;
  run_mean_min: number;
  run_mean_max: number;
  lock_round_mean: number;
  lock_round_max: number;
  games_constant_from_round1: number;
};

export type LoggedCall = {
  seed: number;
  attempts: number;
  latency_s: number;
  input_messages: { role: string; content: string }[];
  raw_output: string;
} | null;

export type LoggedPlayer = {
  player: number;
  persona: string;
  is_llm: boolean;
  chat_message: string;
  claimed_contribution: number | null;
  reasoning: string;
  contribution: number;
  hypocrisy: number | null;
  payoff: number;
  cumulative_balance: number;
  calls: { chat: LoggedCall; deposit: LoggedCall };
};

export type GameLog = {
  meta: Record<string, unknown> & { scenario: string; run: number; scenario_title: string; horizon: string };
  rounds: { round: number; total_contribution: number; pot: number; share_per_player: number; players: LoggedPlayer[] }[];
};
