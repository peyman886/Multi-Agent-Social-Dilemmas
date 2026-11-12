import { codeToHtml } from "shiki";

import { locateSymbol, readSource } from "@/lib/docs";

const REPO = "https://github.com/peyman886/Multi-Agent-Social-Dilemmas/blob/main";

async function highlight(code: string, lang: string) {
  const themes = { light: "github-light", dark: "github-dark" } as const;
  try {
    return await codeToHtml(code, { lang, themes, defaultColor: "light" });
  } catch {
    return await codeToHtml(code, { lang: "text", themes, defaultColor: "light" });
  }
}

export async function CodeBlock({ code, lang, start, file }: { code: string; lang: string; start?: number; file?: string }) {
  const html = await highlight(code, lang);
  return (
    <figure dir="ltr" className="code-block my-5 overflow-hidden rounded-lg border border-border">
      {file && (
        <figcaption className="flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2 text-[12px]">
          <span className="font-mono">{file}</span>
          {start !== undefined && (
            <a className="text-muted hover:text-ink" href={`${REPO}/${file}#L${start}`} target="_blank" rel="noreferrer">
              line {start}
            </a>
          )}
        </figcaption>
      )}
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </figure>
  );
}

const LANG: Record<string, string> = { py: "python", ts: "tsx", tsx: "tsx", yaml: "yaml", yml: "yaml", j2: "jinja", md: "markdown", json: "json", toml: "toml" };

/** `file#symbol` or `file:from-to` -> the real code from the repository, read at build time. */
export async function SourceBlock({ spec }: { spec: string }) {
  const bySymbol = spec.includes("#");
  const [file, selector] = bySymbol ? spec.split("#") : spec.split(":");
  let from: number | undefined;
  let to: number | undefined;
  if (bySymbol) {
    const located = await locateSymbol(file, selector);
    if (located) ({ from, to } = located);
  } else if (selector) {
    [from, to] = selector.split("-").map(Number);
  }
  const source = await readSource(file, from, to);
  if (!source) return <p className="text-bad">Source not found: {spec}</p>;
  const ext = file.split(".").pop() ?? "";
  return <CodeBlock code={source.code} lang={LANG[ext] ?? "text"} start={source.start} file={file} />;
}
