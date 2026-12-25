import tags from "../decks/tags.json" with { type: "json" };
import {
  isRecord,
  kinds,
  type Language,
  type Localized,
  member,
  type Sample,
} from "../shared/content.ts";

const invalid = /[\p{Cc}\p{Cf}]/u;
const whitespace = /\s+/gu;
const lineSpace = /[\r\n\t]/gu;
const slug = /^[a-z0-9][a-z0-9-]{0,64}$/u;
function check(condition: unknown, context: string): asserts condition {
  if (!condition) {
    throw new Error(context);
  }
}
function value(x: unknown, max: number, context: string): asserts x is string {
  check(
    typeof x === "string" && x.trim() && x.length <= max && !invalid.test(x.replace(lineSpace, "")),
    context,
  );
}
function label(x: unknown, max: number, context: string): asserts x is Localized {
  check(isRecord(x) && Object.hasOwn(x, "ja"), context);
  for (const v of Object.values(x)) {
    value(v, max, context);
  }
}
function source(x: unknown, context: string) {
  if (x === undefined) {
    return;
  }
  value(x, 512, context);
  const u = new URL(x);
  check(u.protocol === "https:" && !u.username && !u.password, context);
}
function sample(x: unknown, context: string): asserts x is Sample {
  check(isRecord(x) && member(kinds, x["kind"]), context);
  value(x["text"], 1600, context);
  label(x["meaning"], 320, context);
  if (x["kind"] === "ops" || x["kind"] === "programs") {
    const delimiter = x["kind"] === "ops" ? "\n" : "\n⋯⋯⋯\n";
    const parts = x["text"].split(delimiter);
    check(parts.length >= 2 && parts.every((part) => part.trim()), context);
    for (const translation of Object.values(x["meaning"])) {
      const meanings = translation.split(" ／ ");
      check(
        meanings.length === parts.length && meanings.every((part) => part.trim()),
        `${context} grouped answers`,
      );
    }
  }
  if (x["note"] !== undefined) {
    value(x["note"], 1200, context);
  }
  source(x["source"], context);
}
function language(item: unknown, context: string): asserts item is Language {
  check(isRecord(item), context);
  value(item["id"], 65, context);
  const id = item["id"];
  check(slug.test(id), id);
  const rank = item["rank"];
  if (rank !== undefined) {
    check(Number.isSafeInteger(rank) && Number(rank) > 0, id);
  }
  label(item["name"], 96, id);
  source(item["source"], id);
  const keys: unknown = item["tags"];
  check(
    Array.isArray(keys) &&
      keys.length &&
      new Set(keys).size === keys.length &&
      keys.every((k: unknown) => typeof k === "string" && Object.hasOwn(tags, k)),
    `${id} tags`,
  );
  if (keys.includes("natlang")) {
    check(rank === undefined, `${id} natural languages should not define rank`);
  }
  const samples: unknown = item["samples"];
  check(Array.isArray(samples) && samples.length >= 12, `${id} needs at least 12 samples`);
  const meanings = new Set<string>();
  for (const [i, s] of samples.entries()) {
    sample(s, `${id} #${i}`);
    meanings.add(s.meaning.ja);
  }
  check(meanings.size >= 2, `${id} needs different meanings`);
}
function tier(item: Language): number {
  const ranked = item.rank !== undefined;
  const focus = item.tags.includes("focus");
  if (ranked && focus) {
    return 0;
  }
  if (!ranked && focus) {
    return 1;
  }
  if (!ranked) {
    return 2;
  }
  return 3;
}
export function validate(input: unknown): Language[] {
  for (const [t, v] of Object.entries(tags)) {
    label(v, 64, t);
  }
  check(Array.isArray(input) && input.length, "An array of languages is required");
  const ids = new Set<string>();
  const names = new Set<string>();
  const texts = new Map<string, string>();
  const result: Language[] = [];
  for (const [index, item] of input.entries()) {
    language(item, String(index));
    const name = item.name.ja.normalize().toLowerCase();
    check(!(ids.has(item.id) || names.has(name)), `Duplicate language ${name}`);
    ids.add(item.id);
    names.add(name);
    for (const s of item.samples) {
      const key = s.text.normalize().replace(whitespace, "");
      check(
        !texts.has(key),
        `Duplicate sample in ${item.id} and ${texts.get(key)} ${key.slice(0, 35)}`,
      );
      texts.set(key, item.id);
    }
    result.push(item);
  }
  return result.sort(
    (a, b) =>
      tier(a) - tier(b) ||
      (a.rank !== undefined && b.rank !== undefined ? a.rank - b.rank : 0) ||
      a.name.ja.localeCompare(b.name.ja, "ja") ||
      a.id.localeCompare(b.id, "en"),
  );
}
