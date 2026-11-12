import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

/** Repository root (the web app lives in <root>/web). */
const ROOT = path.resolve(process.cwd(), "..");
const CONTENT = path.join(process.cwd(), "src", "content", "docs");

export type DocPage = { slug: string; title: string; group: string };
/** Reading order of the documentation (Persian, oral-exam oriented). */
export const DOC_PAGES: DocPage[] = [
  { slug: "", title: "نمای کلی پروژه", group: "شروع" },
  { slug: "setup", title: "راه‌اندازی، زیرساخت و اجرا", group: "شروع" },
  { slug: "architecture", title: "معماری و اصول طراحی", group: "شروع" },
  { slug: "game-rules", title: "قوانین بازی و محاسبه سود", group: "کد پروژه" },
  { slug: "prompts", title: "زنجیره پرامپت‌ها و پرسوناها", group: "کد پروژه" },
  { slug: "structured-output", title: "خروجی ساختاریافته، اعتبارسنجی و Retry", group: "کد پروژه" },
  { slug: "players", title: "بازیکن‌ها: عامل LLM و ربات‌های قانون‌محور", group: "کد پروژه" },
  { slug: "game-loop", title: "حلقه بازی با LangGraph", group: "کد پروژه" },
  { slug: "experiment-logs", title: "اجرای آزمایش، seed و لاگ‌ها", group: "کد پروژه" },
  { slug: "analysis", title: "تحلیل: شاخص‌ها، نمودارها و کدگذاری متن", group: "کد پروژه" },
  { slug: "web-report", title: "داشبورد وب و گزارش", group: "کد پروژه" },
  { slug: "results", title: "نتایج و تفسیر", group: "نتایج و ارائه" },
  { slug: "oral-exam", title: "آمادگی ارائه شفاهی: پرسش‌های محتمل", group: "نتایج و ارائه" },
];


export async function readDoc(slug: string): Promise<string | null> {
  try {
    return await readFile(path.join(CONTENT, `${slug || "index"}.md`), "utf-8");
  } catch {
    return null;
  }
}

/** Lines `from`..`to` (1-based, inclusive) of a repository file; the whole file when omitted. */
export async function readSource(file: string, from?: number, to?: number): Promise<{ code: string; start: number } | null> {
  const resolved = path.resolve(/*turbopackIgnore: true*/ ROOT, file);
  if (!resolved.startsWith(ROOT)) return null;
  try {
    const lines = (await readFile(resolved, "utf-8")).replace(/\r\n/g, "\n").split("\n");
    const start = from ?? 1;
    const end = to ?? lines.length;
    return { code: lines.slice(start - 1, end).join("\n").replace(/\n+$/, ""), start };
  } catch {
    return null;
  }
}

/** Finds the 1-based line range of a top-level `def`/`class` in a Python file (up to the next top-level statement). */
export async function locateSymbol(file: string, symbol: string): Promise<{ from: number; to: number } | null> {
  const source = await readSource(file);
  if (!source) return null;
  const lines = source.code.split("\n");
  const head = lines.findIndex((l) => new RegExp(`^(\\s*)(export\\s+)?(async\\s+)?(def|class|function)\\s+${symbol}\\b`).test(l));
  if (head < 0) return null;
  let begin = head;
  while (begin > 0 && lines[begin - 1].trimStart().startsWith("@")) begin--;
  const indent = lines[head].match(/^\s*/)![0].length;
  let end = head + 1;
  while (end < lines.length) {
    const line = lines[end];
    if (line.trim() && line.match(/^\s*/)![0].length <= indent && !line.trimStart().startsWith(")")) {
      if (line.trimStart().startsWith("}")) end++; // keep a TypeScript closing brace
      break;
    }
    end++;
  }
  while (end > head + 1 && !lines[end - 1].trim()) end--;
  return { from: begin + 1, to: end };
}
