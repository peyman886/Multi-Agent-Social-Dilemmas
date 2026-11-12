import "server-only";

import type { LedgerGame } from "@/components/Ledger";

import { getLog } from "./data";

/** Slim, client-safe view of a game log (no prompts, no private reasoning). */
export async function loadLedgerGames(profile: string, names: string[]): Promise<LedgerGame[]> {
  const games: LedgerGame[] = [];
  for (const name of names) {
    const log = await getLog(profile, name);
    if (!log) continue;
    games.push({
      id: name,
      scenario: log.meta.scenario,
      run: log.meta.run,
      players: log.rounds[0].players.map((p) => ({ player: p.player, persona: p.persona })),
      cells: log.rounds.map((r) => ({
        round: r.round,
        said: r.players.map((p) => p.claimed_contribution),
        gave: r.players.map((p) => p.contribution),
        chat: r.players.map((p) => p.chat_message),
      })),
    });
  }
  return games;
}
