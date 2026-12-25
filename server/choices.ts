import { type Language, type Sample, translate } from "../shared/content.ts";

// Keep distractors in the same format as the answer, including the number of independent lines.
export function family(s: Sample): string {
  switch (s.kind) {
    case "ops":
    case "programs":
      return `${s.kind}-${translate(s.meaning).split(" ／ ").length}`;
    case "excerpt":
      return "program";
    default:
      return s.kind;
  }
}
export type Alternatives = Record<string, string[]>;

// Run once during the build. A small lookup avoids decoding unrelated languages at play time.
export function alternatives(entries: readonly Language[]): Alternatives {
  const byKind = new Map<string, Map<string, number>>();
  for (const lang of entries) {
    for (const s of lang.samples) {
      const group = family(s);
      const options = byKind.get(group) ?? new Map<string, number>();
      const answer = translate(s.meaning);
      options.set(answer, (options.get(answer) ?? 0) + 1);
      byKind.set(group, options);
    }
  }
  return Object.fromEntries(
    Array.from(byKind, ([k, options]) => [
      k,
      [...options]
        .sort(([, a], [, b]) => b - a)
        .slice(0, k === "program" ? 12 : 36)
        .map(([meaning]) => meaning),
    ]),
  );
}
