import type { Metadata } from "next";
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono, Vazirmatn } from "next/font/google";

import { Sidebar } from "@/components/shell/Sidebar";

import "katex/dist/katex.min.css";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", weight: ["500", "700", "800"] });
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });
const vazirmatn = Vazirmatn({ subsets: ["arabic", "latin"], variable: "--font-vazirmatn" });

export const metadata: Metadata = {
  title: "Promises and the Pot",
  description: "LLM agents in a repeated Public Goods Game with cheap talk — results, game replays and code documentation.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bricolage.variable} ${instrument.variable} ${jetbrains.variable} ${vazirmatn.variable}`}>
      <body className="min-h-dvh">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-2 p-2 md:flex-row">
          <Sidebar />
          <main className="min-w-0 flex-1 rounded-2xl border border-border bg-surface px-4 py-6 md:px-10 md:py-9">{children}</main>
        </div>
      </body>
    </html>
  );
}
