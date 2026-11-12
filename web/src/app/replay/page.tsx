import type { Metadata } from "next";

import { Replay } from "@/components/Replay";
import { getIndex } from "@/lib/data";

export const metadata: Metadata = { title: "Game replay" };

export default async function ReplayPage() {
  const index = await getIndex();
  return (
    <div>
      <header className="mb-8 max-w-3xl">
        <h1 className="font-display text-[38px] font-extrabold leading-[1.08] tracking-[-0.02em]">Game replay</h1>
        <p className="mt-3 text-[15px] text-muted">
          Step through any logged game round by round: the public messages, the private reasoning, what each player gave, and
          the exact prompt the model received.
        </p>
      </header>
      <Replay index={index} />
    </div>
  );
}
