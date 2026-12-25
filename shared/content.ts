export type Localized = { ja: string; [identifier: string]: string };
export const locale = "ja";
export function translate(value: Localized, language: string = locale): string {
  return value[language] ?? value.ja;
}

export const kinds = [
  "word",
  "phrase",
  "formula",
  "snippet",
  "program",
  "programs",
  "excerpt",
  "ops",
] as const;
export type Kind = (typeof kinds)[number];
export interface Sample {
  text: string;
  kind: Kind;
  meaning: Localized;
  note?: string;
  source?: string;
}
export interface Listing {
  id: string;
  name: Localized;
  rank?: number;
  tags: string[];
}
export interface Language extends Listing {
  samples: Sample[];
  source?: string;
}
export function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
export function member<T extends string | number>(keys: readonly T[], x: unknown): x is T {
  return keys.some((key) => key === x);
}
export function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new RangeError(`Missing item at index ${index}`);
  }
  return item;
}
