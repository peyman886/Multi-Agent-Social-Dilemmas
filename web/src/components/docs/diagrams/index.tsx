import { ClassMap } from "./ClassMap";
import { LayerMap } from "./LayerMap";
import { RoundSequence } from "./RoundSequence";

const DIAGRAMS = { layers: LayerMap, classes: ClassMap, round: RoundSequence } as const;

/** ```diagram layers``` in a docs page -> the interactive architecture diagram of that name. */
export function Diagram({ name }: { name: string }) {
  const Component = DIAGRAMS[name as keyof typeof DIAGRAMS];
  if (!Component) return <p className="text-bad">Unknown diagram: {name}</p>;
  return <Component />;
}
