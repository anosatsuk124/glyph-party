import { mkdir, readdir } from "node:fs/promises";
import process from "node:process";
import { pack } from "../server/pack.ts";
import { validate } from "./validate.ts";

const files = (await readdir("decks"))
  .filter((f) => f.endsWith(".json") && f !== "tags.json")
  .sort();
const rows: unknown[] = [];
for (const file of files) {
  const data: unknown = await Bun.file(`decks/${file}`).json();
  if (!Array.isArray(data)) {
    throw new TypeError(file);
  }
  rows.push(...data);
}
const deck = validate(rows);
const catalog = deck.map(({ name, id, tags, rank }) =>
  rank === undefined ? { name, id, tags } : { name, id, tags, rank },
);
const count = deck.reduce((n, l) => n + l.samples.length, 0);
await mkdir("generated", { recursive: true });
const { body, manifest } = pack(deck);
await Bun.write("generated/deck.txt", body);
await Bun.write("generated/manifest.txt", manifest);
await Bun.write("generated/catalog.json", JSON.stringify({ catalog, count }));
process.stdout.write(`${deck.length} languages / ${count} samples\n`);
