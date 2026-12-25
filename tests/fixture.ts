import { readdirSync, readFileSync } from "node:fs";
import { validate } from "../scripts/validate.ts";
import { act, arrive, catalog, initial, tick, view } from "../server/engine.ts";
import { type Action, defaults, type Settings } from "../shared/game.ts";

const data: unknown[] = [];
for (const f of readdirSync("decks").sort()) {
  if (f.endsWith(".json") && f !== "tags.json") {
    const pack: unknown = JSON.parse(readFileSync(`decks/${f}`, "utf8"));
    if (!Array.isArray(pack)) {
      throw new TypeError(f);
    }
    data.push(...pack);
  }
}
export const db = catalog(validate(data));
export function seeded(seed: number) {
  let x = seed;
  return () => {
    x = (Math.imul(x, 1_664_525) + 1_013_904_223) >>> 0;
    return x / 4_294_967_296;
  };
}
export function setup(patch: Partial<Settings> = {}, count = 1, seed = 42, collection = db) {
  const game = initial();
  const rng = seeded(seed);
  let now = 100;
  const peers = Array.from({ length: count }, (_, i) => `p${i}`);
  for (const p of peers) {
    arrive(game, p, p, now);
  }
  const apply = (a: Action, id = "p0") => act(collection, game, id, a, now, rng);
  const run = (type: "start" | "next" | "reset", id = "p0") => apply({ type, step: game.step }, id);
  const choose = (index: number, id = "p0") => apply({ type: "pick", index, step: game.step }, id);
  const frame = () => view(collection, game, now);
  const expire = () => {
    now = game.deadline;
    return tick(game, now);
  };
  const answer = () => {
    if (!game.quiz) {
      throw new Error("Quiz required");
    }
    return game.quiz.correct;
  };
  apply({ type: "settings", settings: { ...defaults(), ...patch } });
  return { game, peers, frame, apply, choose, run, expire, answer };
}
