import { describe, expect, test as it } from "bun:test";
import { arrive } from "../server/engine.ts";
import { at } from "../shared/content.ts";
import { transitionSound } from "../shared/sound.ts";
import { setup } from "./fixture.ts";

describe("sound transitions", () => {
  it("maps lobby join, memory flips, pairs, misses, and completion", () => {
    const { game, frame, run, choose, expire } = setup({ mode: "memory", pairs: 2 });
    const snap = () => structuredClone(frame());
    const lobby1 = snap();
    arrive(game, "p1", "guest", 150);
    const lobby2 = snap();
    expect(transitionSound(lobby1, lobby2, "p0")).toBe("join");

    run("start");
    const started = snap();
    expect(transitionSound(lobby2, started, "p0")).toBe("start");

    const firstLang = at(game.tiles, 0).card.lang;
    const mismatch = game.tiles.findIndex((t) => t.card.lang !== firstLang);
    choose(0);
    const flipped = snap();
    expect(transitionSound(started, flipped, "p0")).toBe("flip");

    choose(mismatch);
    const missed = snap();
    expect(transitionSound(flipped, missed, "p0")).toBe("miss");
    expire();

    const afterMiss = snap();
    const match = game.tiles.findIndex((t, i) => i !== 0 && t.card.lang === firstLang);
    choose(0, "p1");
    const flip1 = snap();
    expect(transitionSound(afterMiss, flip1, "p1")).toBe("flip");
    choose(match, "p1");
    const paired = snap();
    expect(transitionSound(flip1, paired, "p1")).toBe("pair");
    expire();

    const a = game.tiles.findIndex((t) => !t.owner);
    const b = game.tiles.findIndex(
      (t, i) => i !== a && t.card.lang === at(game.tiles, a).card.lang,
    );
    choose(a, "p1");
    choose(b, "p1");
    const beforeOver = snap();
    expire();
    const over = snap();
    expect(transitionSound(beforeOver, over, "p1")).toBe("finish");
  });

  it("maps quiz picks, buzz misses, reveals, timeouts, and set transitions", () => {
    const { frame, run, choose, answer, expire } = setup(
      { mode: "mix", sets: 2, pace: "alternate", questions: 2, choices: 4 },
      2,
    );
    const snap = () => structuredClone(frame());
    const lobby = snap();
    run("start");
    const q1 = snap();
    expect(transitionSound(lobby, q1, "p0")).toBe("start");

    const correct = answer();
    choose(correct, "p0");
    const picked = snap();
    expect(transitionSound(q1, picked, "p0")).toBe("pick");
    expect(transitionSound(q1, picked, "p1")).toBeNull();

    choose((correct + 1) % 4, "p1");
    const reveal1 = snap();
    expect(transitionSound(picked, reveal1, "p0")).toBe("correct");
    expect(transitionSound(picked, reveal1, "p1")).toBe("wrong");

    run("next");
    const q2 = snap();
    expect(transitionSound(reveal1, q2, "p0")).toBe("flip");

    expire();
    const timeoutReveal = snap();
    expect(transitionSound(q2, timeoutReveal, "p0")).toBe("timeout");

    run("next");
    const between = snap();
    expect(transitionSound(timeoutReveal, between, "p0")).toBe("setEnd");

    run("next");
    const buzzQ = snap();
    expect(transitionSound(between, buzzQ, "p0")).toBe("start");

    const buzzCorrect = answer();
    choose((buzzCorrect + 1) % 4, "p0");
    const buzzWrong = snap();
    expect(transitionSound(buzzQ, buzzWrong, "p0")).toBe("wrong");
    expect(transitionSound(buzzQ, buzzWrong, "p1")).toBeNull();
  });
});
