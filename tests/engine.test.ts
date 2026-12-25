import { describe, expect, test as it } from "bun:test";
import { act, arrive, catalog, depart, type Game, tick, view } from "../server/engine.ts";
import { at } from "../shared/content.ts";
import { defaults } from "../shared/game.ts";
import { db, seeded, setup } from "./fixture.ts";

describe("memory", () => {
  it("fixed board, hidden keys, no single-card replay, turn order and mismatch recovery", () => {
    const { game, frame, choose, expire, run } = setup({}, 2);
    run("start");
    const board = structuredClone(game.tiles);
    expect(board.length).toBe(10);
    const first = at(board, 0).card;
    const other = board.findIndex((t) => t.card.lang !== first.lang);
    expect(frame().tiles.every((t) => t.front === null && t.solution === null)).toBe(true);
    expect(choose(0, "p1")).toBe(false);
    expect(choose(0)).toBe(true);
    const fixed = at(frame().tiles, 0).front;
    expect(at(frame().tiles, 0).solution).toBeNull();
    expect(choose(0)).toBe(false);
    expect(choose(other)).toBe(true);
    expect(game.phase).toBe("peek");
    expect(frame().tiles.filter((t) => t.front).length).toBe(2);
    expect(choose(3)).toBe(false);
    expect(tick(game, game.deadline - 1)).toBe(false);
    expect(expire()).toBe(true);
    expect(game.turn).toBe("p1");
    expect(game.tiles).toEqual(board);
    expect(choose(0, "p1")).toBe(true);
    expect(at(frame().tiles, 0).front).toEqual(fixed);
  });
  it("one person can finish every pair, keep the turn, review the keys and replay", () => {
    const { game, frame, choose, expire, run } = setup({ pairs: 12, cap: 0 });
    run("start");
    for (let i = 0; i < 12; i++) {
      const a = game.tiles.findIndex((slot) => !slot.owner);
      const card = at(game.tiles, a).card;
      const b = game.tiles.findIndex((slot, n) => n !== a && slot.card.lang === card.lang);
      expect(at(game.tiles, b).card.sample).not.toBe(card.sample);
      choose(a);
      choose(b);
      expect(at(frame().tiles, a).solution?.name).toBe(at(frame().tiles, b).solution?.name ?? "");
      expect(at(frame().tiles, a).solution?.name).toBeTruthy();
      expire();
    }
    expect(game.phase).toBe("over");
    expect(at(game.players, 0).score).toBe(1200);
    expect(game.moves).toBe(12);
    run("reset");
    expect(game.phase).toBe("lobby");
    expect(game.tiles).toHaveLength(0);
    expect(at(game.players, 0).score).toBe(0);
    expect(run("start")).toBe(true);
  });
  it("elapsed turn, a mid-turn disconnect and an empty room can recover", () => {
    const { game, choose, run, expire } = setup({}, 2);
    run("start");
    choose(0);
    expire();
    expect(game.turn).toBe("p1");
    expect(game.flips).toHaveLength(0);
    depart(game, "p1", 40_000);
    expect(game.turn).toBe("p0");
    depart(game, "p0", 40_100);
    expect(game.deadline).toBe(0);
    arrive(game, "p1", "again", 42_000);
    expect(game.turn).toBe("p1");
    expect(game.host).toBe("p1");
    expect(game.deadline).toBeGreaterThan(42_000);
  });
});
describe("quizzes", () => {
  const oneLanguage = catalog(db.entries.filter((lang) => lang.id === "bnf"));
  it("12 players can answer at one step, with no score or choice leak until reveal", () => {
    const { game, peers, choose, run, frame, answer } = setup(
      { mode: "identify", cap: 0, choices: 10 },
      12,
    );
    run("start");
    const correct = answer();
    expect(frame().quiz?.options.length).toBe(10);
    expect(frame().quiz?.language).toBeNull();
    expect(frame().quiz?.solution).toBeNull();
    expect(frame().quiz?.correct).toBeNull();
    for (const peer of peers.slice(0, -1)) {
      expect(choose(correct, peer)).toBe(true);
      expect(choose(correct, peer)).toBe(false);
    }
    expect(game.phase).toBe("quiz");
    expect(frame().players.every((p) => p.score === 0 && p.choice === null)).toBe(true);
    choose((correct + 1) % 10, "p11");
    expect(game.phase).toBe("reveal");
    expect(game.players.filter((p) => p.score === 100)).toHaveLength(11);
    expect(frame().quiz?.correct).toBe(correct);
    expect(frame().quiz?.solution?.name).toBe(game.quiz?.options[correct] ?? "");
  });
  it("meaning quiz with a single language and ten distinct options", () => {
    const { game, run, answer, choose, frame } = setup(
      {
        mode: "interpret",
        choices: 10,
        questions: 1,
      },
      1,
      42,
      oneLanguage,
    );
    expect(run("start")).toBe(true);
    expect(game.pool).toHaveLength(1);
    const q = frame().quiz;
    expect(new Set(q?.options).size).toBe(10);
    expect(q?.language).toBeTruthy();
    const n = answer();
    choose(n);
    expect(frame().quiz?.solution?.meaning).toBe(q?.options[n] ?? "");
    run("next");
    expect(game.phase).toBe("over");
  });
  for (const mode of ["identify", "interpret"] as const) {
    it(`${mode} locks a wrong buzzer, accepts the first correct answer and rejects late packets`, () => {
      const { game, run, choose, answer, apply } = setup({ mode, pace: "buzz" }, 3);
      run("start");
      const n = answer();
      const step = game.step;
      expect(choose((n + 1) % 4)).toBe(true);
      expect(choose(n)).toBe(false);
      expect(choose(n, "p2")).toBe(true);
      expect(game.phase).toBe("reveal");
      expect(choose(n, "p1")).toBe(false);
      expect(game.players.map((p) => p.score)).toEqual([0, 0, 100]);
      run("next");
      expect(apply({ type: "pick", step, index: n }, "p1")).toBe(false);
    });
  }
  it("server time cutoff and retried alarms never award twice", () => {
    const { game, run, answer, choose, expire } = setup({ mode: "interpret" }, 2);
    run("start");
    choose(answer());
    expect(
      act(
        db,
        game,
        "p1",
        { type: "pick", index: answer(), step: game.step },
        game.deadline,
        seeded(2),
      ),
    ).toBe(false);
    expire();
    expect(game.phase).toBe("reveal");
    expect(tick(game, 100_000)).toBe(false);
    expect(game.players.map((p) => p.score)).toEqual([100, 0]);
  });
  it("a language's samples are not repeated before exhaustion", () => {
    const { run, answer, choose, frame } = setup(
      {
        mode: "interpret",
        questions: 12,
      },
      1,
      42,
      oneLanguage,
    );
    run("start");
    const prompts = new Set<string>();
    for (let i = 0; i < 12; i++) {
      prompts.add(frame().quiz?.front.text ?? "");
      choose(answer());
      run("next");
    }
    expect(prompts.size).toBe(12);
  });
});
describe("room integrity and match schedule", () => {
  it("only host can configure, advance, start and reset", () => {
    const { game, run, apply, choose, answer } = setup({ mode: "identify" }, 2);
    expect(apply({ type: "settings", settings: defaults() }, "p1")).toBe(false);
    expect(run("start", "p1")).toBe(false);
    run("start");
    expect(apply({ type: "settings", settings: defaults() })).toBe(false);
    choose(answer());
    choose(answer(), "p1");
    expect(run("next", "p1")).toBe(false);
    expect(run("reset", "p1")).toBe(false);
    depart(game, "p0", 500);
    expect(game.host).toBe("p1");
    expect(run("next", "p1")).toBe(true);
  });
  it("an arriving observer waits for the next set and rejoining keeps points", () => {
    const { game, run, answer, choose } = setup({ mode: "mix", questions: 1 }, 2);
    run("start");
    arrive(game, "p2", "watch", 200);
    expect(choose(answer(), "p2")).toBe(false);
    choose(answer());
    depart(game, "p1", 250);
    expect(game.phase).toBe("reveal");
    depart(game, "p0", 300);
    arrive(game, "p0", "back", 400);
    expect(game.players).toHaveLength(3);
    expect(at(game.players, 0).score).toBe(100);
    run("next", "p2");
    run("next", "p2");
    expect(at(game.players, 2).playing).toBe(true);
  });
  it("three-set cycle preserves totals and changes quiz speed", () => {
    const { game, frame, run, choose, answer, expire } = setup({
      mode: "mix",
      sets: 3,
      pace: "alternate",
      questions: 1,
      pairs: 2,
    });
    run("start");
    expect(frame().round).toEqual({ style: "identify", speed: "all" });
    choose(answer());
    run("next");
    run("next");
    expect(frame().round).toEqual({ style: "interpret", speed: "buzz" });
    choose(answer());
    run("next");
    run("next");
    expect(frame().round.style).toBe("memory");
    for (let i = 0; i < 2; i++) {
      const first = game.tiles.findIndex((t) => !t.owner);
      const second = game.tiles.findIndex(
        (t, j) => j !== first && t.card.lang === at(game.tiles, first).card.lang,
      );
      choose(first);
      choose(second);
      expire();
    }
    expect(game.phase).toBe("over");
    expect(game.history.map((h) => at(h.points, 0).gain)).toEqual([100, 100, 200]);
    expect(at(game.players, 0).score).toBe(400);
  });
  it("random mix never repeats a style and survives serialization", () => {
    const { game, run } = setup({ mode: "random", sets: 12, cap: 0, shuffle: true }, 14);
    run("start");
    expect(game.plan).toHaveLength(12);
    expect(game.plan.every((r, i) => r.style !== game.plan[i - 1]?.style)).toBe(true);
    const copy: Game = JSON.parse(JSON.stringify(game));
    expect(view(db, copy, 200)).toEqual(view(db, game, 200));
  });
  it("many seeded sessions of every mode terminate with fresh, legal moves", () => {
    const optionSizes = new Set<number>();
    for (let seed = 0; seed < 45; seed++) {
      const mode = at(["memory", "identify", "interpret", "mix", "random"] as const, seed % 5);
      const { game, run, choose, answer, expire, frame } = setup(
        { mode, sets: 5, questions: 3, shuffle: true, pairs: 4, cap: 30 },
        1,
        seed,
      );
      run("start");
      let limit = 150;
      while (game.phase !== "over" && limit > 0) {
        limit--;
        if (game.phase === "memory") {
          const first = game.tiles.findIndex((t) => !t.owner);
          const second = game.tiles.findIndex(
            (t, i) => i !== first && at(game.tiles, first).card.lang === t.card.lang,
          );
          choose(first);
          choose(second);
          expire();
        } else if (game.phase === "quiz") {
          const q = frame().quiz;
          optionSizes.add(new Set(q?.options).size);
          choose(answer());
        } else {
          run("next");
        }
      }
      expect(game.phase).toBe("over");
      expect(game.history.length).toBe(game.plan.length);
    }
    expect([...optionSizes]).toEqual([4]);
  });
});

it("forms a ten-way meaning quiz for every shipped language, with matching group sizes", () => {
  const rng = seeded(456);
  for (const lang of db.entries) {
    const { game } = setup({ mode: "interpret", questions: 1, choices: 10 });
    const single = { entries: [lang], byId: db.byId, hints: db.hints };
    if (!act(single, game, "p0", { type: "start", step: game.step }, 100, rng)) {
      throw new Error(lang.id);
    }
    const q = game.quiz;
    if (!q) {
      throw new Error(lang.id);
    }
    const s = at(lang.samples, q.target.sample);
    expect(new Set(q.options).size).toBe(10);
    expect(q.options[q.correct]).toBe(s.meaning.ja);
    const lines = s.meaning.ja.split(" ／ ").length;
    expect(q.options.every((v) => v.split(" ／ ").length === lines)).toBe(true);
  }
});
