import info from "../../generated/catalog.json" with { type: "json" };
import { type Listing, translate } from "../../shared/content.ts";
import { tagNames } from "../../shared/game.ts";
export const catalog: Listing[] = info.catalog;
export const patternCount = info.count;
export function tagName(key: string): string {
  const item = tagNames[key];
  return item ? translate(item) : key;
}
export const counts = new Map(
  Object.keys(tagNames).map((k) => [k, catalog.filter((l) => l.tags.includes(k)).length]),
);
export const formatted = (n: number) => n.toLocaleString("ja-JP");
