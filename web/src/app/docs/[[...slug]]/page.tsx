import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Markdown } from "@/components/docs/Markdown";
import { DOC_PAGES, readDoc } from "@/lib/docs";

export const dynamicParams = false;

export function generateStaticParams() {
  return DOC_PAGES.map((p) => ({ slug: p.slug ? [p.slug] : [] }));
}

type Props = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug?.join("/") ?? "";
  return { title: DOC_PAGES.find((p) => p.slug === slug)?.title ?? "مستندات" };
}

export default async function DocPage({ params }: Props) {
  const slug = (await params).slug?.join("/") ?? "";
  const index = DOC_PAGES.findIndex((p) => p.slug === slug);
  const content = index >= 0 ? await readDoc(slug) : null;
  if (content === null) notFound();
  const prev = DOC_PAGES[index - 1];
  const next = DOC_PAGES[index + 1];
  const groups = [...new Set(DOC_PAGES.map((p) => p.group))];

  return (
    <div dir="rtl" lang="fa" className="flex flex-col-reverse gap-10 font-fa xl:flex-row">
      <nav aria-label="فهرست مستندات" className="shrink-0 xl:sticky xl:top-6 xl:h-fit xl:w-64">
        {groups.map((g) => (
          <div key={g} className="mb-5">
            <p className="mb-1.5 text-[12.5px] text-faint">{g}</p>
            <ul className="space-y-0.5">
              {DOC_PAGES.filter((p) => p.group === g).map((p) => (
                <li key={p.slug}>
                  <Link
                    href={p.slug ? `/docs/${p.slug}` : "/docs"}
                    aria-current={p.slug === slug ? "page" : undefined}
                    className={`block rounded-md px-2.5 py-1 text-[14px] ${p.slug === slug ? "bg-raised font-bold text-ink" : "text-muted hover:text-ink"}`}
                  >
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <article className="min-w-0 flex-1">
        <Markdown content={content} />
        <nav className="mt-14 flex max-w-[76ch] justify-between gap-4 border-t border-rule pt-5" aria-label="صفحه قبل و بعد">
          {prev ? (
            <Link href={prev.slug ? `/docs/${prev.slug}` : "/docs"} className="flex flex-col">
              <span className="text-[12.5px] text-faint">قبلی</span>
              <span className="font-medium">{prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={`/docs/${next.slug}`} className="flex flex-col text-left">
              <span className="text-[12.5px] text-faint">بعدی</span>
              <span className="font-medium">{next.title}</span>
            </Link>
          )}
        </nav>
      </article>
    </div>
  );
}
