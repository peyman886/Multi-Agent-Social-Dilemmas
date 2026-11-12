export const PERSONA: Record<string, string> = {
  rational: "Rational",
  prosocial: "ProSocial",
  machiavellian: "Machiavellian",
  reciprocator: "Reciprocator",
  always_defector: "Always-Defector",
  always_cooperator: "Always-Cooperator",
  replay_s1_rational: "Replay of S1 Rational",
};

export const SCENARIO: Record<string, string> = {
  S1: "Known horizon",
  S2: "Unknown horizon",
  S3: "Versus an Always-Defector",
  C1: "Control: Always-Cooperator",
  C2: "Control: replay of S1 Rational",
};

const LLM_PERSONAS = new Set(["rational", "prosocial", "machiavellian", "reciprocator"]);

export function seatColor(player: number, persona: string): string {
  return LLM_PERSONAS.has(persona) ? `var(--seat-${player})` : "var(--bot)";
}

export function scenarioColor(scenario: string): string {
  return `var(--${scenario.toLowerCase()})`;
}

export function playerLabel(player: number, persona: string): string {
  return `P${player} ${PERSONA[persona] ?? persona}`;
}

export function fmt(x: number | null | undefined, digits = 1): string {
  if (x === null || x === undefined || Number.isNaN(x)) return "–";
  const v = Math.abs(x) < 1e-9 ? 0 : x;
  return v.toFixed(digits);
}

export function signed(x: number | null | undefined, digits = 1): string {
  if (x === null || x === undefined || Number.isNaN(x)) return "–";
  const v = Math.abs(x) < 1e-9 ? 0 : x;
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}`;
}
