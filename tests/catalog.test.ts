import { describe, expect, test as it } from "bun:test";
import example from "../docs/example.json" with { type: "json" };
import { validate } from "../scripts/validate.ts";
import { pack, unpack } from "../server/pack.ts";
import { at, translate } from "../shared/content.ts";
import {
  action,
  caps,
  defaults,
  filtered,
  roomPattern,
  settings,
  tagNames,
} from "../shared/game.ts";
import { db, setup } from "./fixture.ts";

describe("content integrity", () => {
  it("the checked-in collection has at least 2,000 IDs, 12 texts per language, and no normalized duplicates", () => {
    expect(db.byId.size).toBeGreaterThanOrEqual(2000);
    expect(db.entries.every((d) => d.samples.length >= 12)).toBe(true);
    expect(db.entries.slice(0, 5).map((d) => d.id)).toEqual([
      "python",
      "rust",
      "html",
      "esperanto",
      "lambda",
    ]);
    expect(db.entries.reduce((sum, d) => sum + d.samples.length, 0)).toBeGreaterThanOrEqual(
      db.byId.size * 12,
    );
  });
  it("every named pack and tag resolves", () => {
    for (const key of [
      "lojban",
      "loglan",
      "toaq",
      "lineparine",
      "arka",
      "klingon",
      "baronh",
      "hilbert",
      "newton",
      "lambda",
      "rust",
      "prolog",
      "lean",
    ]) {
      expect(db.byId.has(key)).toBe(true);
    }
    for (const tag of Object.keys(tagNames)) {
      expect(db.entries.some((e) => e.tags.includes(tag))).toBe(true);
    }
    const natlangs = db.entries.filter((e) => e.tags.includes("natlang"));
    expect(natlangs.length).toBeGreaterThanOrEqual(1700);
    expect(natlangs.every((e) => e.rank === undefined)).toBe(true);
    const classical = natlangs.filter((e) => e.tags.includes("classical"));
    expect(classical.length).toBeGreaterThanOrEqual(55);
    const dialects = natlangs.filter((e) => e.tags.includes("dialect"));
    expect(dialects.length).toBeGreaterThanOrEqual(200);
    for (const familyTag of [
      "ie",
      "sino-tibetan",
      "niger-congo",
      "austronesian",
      "afroasiatic",
      "papuan",
      "australian",
    ]) {
      const share = natlangs.filter((e) => e.tags.includes(familyTag)).length / natlangs.length;
      expect(share).toBeGreaterThan(0.03);
      expect(share).toBeLessThan(0.2);
    }
    for (const key of [
      "japanese",
      "english",
      "mandarin",
      "arabic",
      "swahili",
      "basque",
      "quechua",
      "hixkaryana",
      "inuktitut",
      "cherokee",
      "sumerian",
      "ancient-egyptian",
      "akkadian",
      "hittite",
      "old-english",
      "old-norse",
      "old-japanese",
      "classical-maya",
      "kansai-japanese",
      "tsugaru-japanese",
      "hakata-japanese",
      "miyako",
      "teochew",
      "levantine-arabic",
      "scots",
      "sicilian",
    ]) {
      expect(db.byId.has(key)).toBe(true);
    }
  });
  it("bad links, short decks, duplicate samples, missing translations, and unsupported tags fail the build", () => {
    const input = at(db.entries, 0);
    expect(() => validate([{ ...input, source: "data:text/html,bad" }])).toThrow();
    expect(() => validate([{ ...input, samples: input.samples.slice(0, 11) }])).toThrow();
    expect(() => validate([input, { ...input, id: "second", name: { ja: "other" } }])).toThrow();
    expect(() => validate([{ ...input, name: { en: "X" } }])).toThrow();
    expect(() => validate([{ ...input, tags: ["missing"] }])).toThrow();
    expect(() =>
      validate([{ ...input, id: "ranked-nat", name: { ja: "demo" }, rank: 10, tags: ["natlang"] }]),
    ).toThrow();
    const { rank: _omitted, ...unranked } = input;
    expect(
      validate([{ ...unranked, id: "unranked-nat", name: { ja: "demo" }, tags: ["natlang"] }]),
    ).toHaveLength(1);
  });
  it("the example can be dropped into the collection, but misaligned commands cannot", () => {
    expect(validate(example)).toHaveLength(1);
    const demo = at(example, 0);
    const invalid = {
      ...demo,
      samples: [...demo.samples, { kind: "ops", text: "push\npop", meaning: { ja: "追加" } }],
    };
    expect(() => validate([invalid])).toThrow("grouped answers");
  });
  it("locale fallback", () => {
    expect(translate({ ja: "ねこ", en: "cat" }, "en")).toBe("cat");
    expect(translate({ ja: "ねこ" }, "it")).toBe("ねこ");
  });
  it("tag union and intersection precede the preset cap", () => {
    const s = { ...defaults(), tags: ["logic", "conlang"] };
    const all = filtered(db.entries, s);
    const both = filtered(db.entries, { ...s, intersect: true });
    expect(both.length).toBeLessThan(all.length);
    expect(both.every((d) => d.tags.includes("logic") && d.tags.includes("conlang"))).toBe(true);
    const table = setup({ tags: ["functional"], cap: 5 });
    expect(table.run("start")).toBe(true);
    expect(table.game.pool.every((id) => db.byId.get(id)?.tags.includes("functional"))).toBe(true);
  });
  it("every cap, all, shuffled subset and empty intersection", () => {
    for (const cap of caps) {
      const table = setup({ cap });
      expect(table.run("start")).toBe(true);
      expect(table.game.pool.length).toBe(cap || db.entries.length);
    }
    const random = setup({ shuffle: true, cap: 10 });
    random.run("start");
    expect(random.game.pool).not.toEqual(db.entries.slice(0, 10).map((d) => d.id));
    expect(setup({ tags: ["loglang", "hardware"], intersect: true }).run("start")).toBe(false);
  });
});
describe("wire validation", () => {
  it("limits, unknown values and malformed payloads", () => {
    const s = defaults();
    expect(settings(s)).toEqual(s);
    for (const patch of [
      { mode: "other" },
      { cap: 99 },
      { seconds: 0 },
      { questions: 31 },
      { pairs: 1 },
      { choices: 11 },
      { choices: 2.5 },
      { tags: ["art", "art"] },
      { tags: ["constructor"] },
      { tags: ["__proto__"] },
      { shuffle: 1 },
      { mode: "mix", sets: 1 },
    ]) {
      expect(settings({ ...s, ...patch })).toBeNull();
    }
    for (const invalid of [
      null,
      3,
      "pick",
      [],
      {},
      { type: "pick", step: 1, index: -1 },
      { type: "pick", step: 0, index: 24 },
      { type: "start", step: Number.NaN },
      { type: "settings", settings: [] },
    ]) {
      expect(action(invalid)).toBeNull();
    }
    expect(action({ type: "pick", step: 0, index: 7, points: 900 })).toEqual({
      type: "pick",
      step: 0,
      index: 7,
    });
    expect(roomPattern.test("12345678")).toBe(false);
    expect(roomPattern.test("ABCD2345")).toBe(true);
  });
});

it("lazy Worker data decoding preserves every sample, symbol and attribution", () => {
  const packed = pack(db.entries);
  const { entries: result, hints } = unpack(packed.manifest, packed.body);
  expect(hints).toEqual(db.hints);
  expect(result.length).toBe(db.entries.length);
  for (const [id, language] of result.entries()) {
    const original = at(db.entries, id);
    expect(language.samples).toEqual(original.samples);
    expect(language.source).toEqual(original.source);
    expect(language.id).toBe(original.id);
  }
});
