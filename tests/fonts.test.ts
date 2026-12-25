import { describe, expect, test as it } from "bun:test";
import { existsSync } from "node:fs";
import tags from "../decks/tags.json" with { type: "json" };
import { kindsJa, modesJa, nicknames, pacesJa, t } from "../web/src/ja.ts";

interface FaceSpec {
  family: string;
  file: string;
  ranges: [number, number][];
}

const blockPattern = /@font-face\s*\{([^}]*)\}/gu;
const familyPattern = /font-family:\s*([^;\n]+)/u;
const filePattern = /url\("([^"]+)"\)/u;
const rangeListPattern = /unicode-range:\s*([^;]+)/su;
const rangePartPattern = /U\+([0-9A-Fa-f]+)(?:-([0-9A-Fa-f]+))?/u;

function parseFaces(css: string): FaceSpec[] {
  const faces: FaceSpec[] = [];
  for (const match of css.matchAll(blockPattern)) {
    const body = match[1] ?? "";
    const family = familyPattern.exec(body)?.[1]?.trim() ?? "";
    const file = filePattern.exec(body)?.[1]?.trim() ?? "";
    const rangeRaw = rangeListPattern.exec(body)?.[1] ?? "";
    const ranges: [number, number][] = [];
    for (const part of rangeRaw.split(",")) {
      const m = rangePartPattern.exec(part);
      if (m?.[1]) {
        const start = Number.parseInt(m[1], 16);
        const end = m[2] ? Number.parseInt(m[2], 16) : start;
        ranges.push([start, end]);
      }
    }
    faces.push({ family, file, ranges });
  }
  return faces;
}

function covers(faces: readonly FaceSpec[], family: string, text: string): string[] {
  const matching = faces.filter((f) => f.family === family);
  const missing = new Set<string>();
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp < 0x20) {
      continue;
    }
    const ok = matching.some((f) => f.ranges.some(([s, e]) => cp >= s && cp <= e));
    if (!ok) {
      missing.add(ch);
    }
  }
  return [...missing];
}

describe("bundled web fonts", () => {
  it("every referenced WOFF2 slice exists on disk", async () => {
    const css = await Bun.file("web/src/fonts.css").text();
    const faces = parseFaces(css);
    expect(faces.length).toBeGreaterThanOrEqual(10);
    for (const face of faces) {
      expect(face.file.startsWith("/fonts/")).toBe(true);
      expect(existsSync(`web/public${face.file}`)).toBe(true);
    }
  });

  it("Display covers brand, title, and memory card back glyph (?)", async () => {
    const css = await Bun.file("web/src/fonts.css").text();
    const faces = parseFaces(css);
    expect(covers(faces, "Display", "GLYPH PARTY コトバト！？?")).toEqual([]);
  });

  it("Round covers all UI text, nicknames, and tag labels without patchy fallback", async () => {
    const css = await Bun.file("web/src/fonts.css").text();
    const faces = parseFaces(css);
    const uiStrings = [
      ...Object.values(t),
      ...Object.values(kindsJa),
      ...Object.values(pacesJa),
      ...Object.values(modesJa).flatMap((m) => [m.title, m.brief, m.help]),
      ...nicknames,
      ...Object.values(tags).map((v) => v.ja),
    ].join("");
    expect(covers(faces, "Round", uiStrings)).toEqual([]);
  });
});
