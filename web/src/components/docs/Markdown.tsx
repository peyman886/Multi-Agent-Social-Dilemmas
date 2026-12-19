import Link from "next/link";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { CodeBlock, SourceBlock } from "./CodeBlock";
import { Diagram } from "./diagrams";

/**
 * Renders a Persian documentation page. A code-fence extension keeps the docs tied to the code:
 *   ```source src/masd/game/rules.py#PublicGoodsRules```  -> that class, read from the repository
 *   ```source src/masd/game/rules.py:20-40```             -> those lines
 *   ```diagram layers```                                   -> an interactive architecture diagram
 */
export function Markdown({ content }: { content: string }) {
  return (
    <div className="prose-fa">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          pre: ({ children }) => <>{children}</>,
          code: ({ node, className, children }) => {
            const text = String(children ?? "");
            const lang = /language-([\w-]+)/.exec(className ?? "")?.[1];
            const meta = (node?.data as { meta?: string } | undefined)?.meta;
            if (lang === "source") return <SourceBlock spec={(meta ?? text).trim()} />;
            if (lang === "diagram") return <Diagram name={(meta ?? text).trim()} />;
            if (!lang && !text.includes("\n")) return <code>{children}</code>;
            return <CodeBlock code={text.replace(/\n$/, "")} lang={lang ?? "text"} />;
          },
          a: ({ href = "", children }) =>
            href.startsWith("/") ? (
              <Link href={href}>{children}</Link>
            ) : (
              <a href={href} target="_blank" rel="noreferrer">{children}</a>
            ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table>{children}</table>
            </div>
          ),
          // A cell that starts with a number or an English term is laid out left-to-right, so the
          // bidi algorithm cannot reorder "−1.5 [−3, 0]" or "S1_run1.json" inside a Persian table.
          td: ({ children }) => {
            const ltr = typeof children === "string" && /^[\s\d+\-−–.[(A-Za-z]/.test(children);
            return ltr ? <td dir="ltr" style={{ textAlign: "right" }}>{children}</td> : <td>{children}</td>;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
