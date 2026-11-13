import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import type { Analysis, DataIndex, GameLog } from "./types";

const DATA_DIR = path.join(process.cwd(), "public", "data");

async function readJson<T>(...parts: string[]): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path.join(DATA_DIR, ...parts), "utf-8")) as T;
  } catch {
    return null;
  }
}

/** The profile marked as the main (graded) experiment by `masd export-web` (configs/experiment.yaml). */
export function gradedProfile(index: DataIndex): string | undefined {
  return Object.keys(index).find((p) => index[p].graded) ?? Object.keys(index)[0];
}

export async function getIndex(): Promise<DataIndex> {
  return (await readJson<DataIndex>("index.json")) ?? {};
}

export async function getAnalysis(profile: string): Promise<Analysis | null> {
  return readJson<Analysis>(profile, "analysis.json");
}

export async function getLog(profile: string, name: string): Promise<GameLog | null> {
  return readJson<GameLog>(profile, "logs", `${name}.json`);
}
