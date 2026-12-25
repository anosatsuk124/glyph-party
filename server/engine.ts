import { at, type Language, type Sample, translate } from "../shared/content.ts";
import {
  type Action,
  defaults,
  filtered,
  type Key,
  type Person,
  type Phase,
  poolSize,
  type Round,
  required,
  type Settings,
  type Snapshot,
  type Speed,
  type Style,
  type Summary,
} from "../shared/game.ts";

import { type Alternatives, alternatives, family } from "./choices.ts";
export type Random = () => number;
interface Card {
  lang: string;
  sample: number;
}
interface Slot {
  card: Card;
  owner: string;
}
interface Quiz {
  target: Card;
  options: string[];
  correct: number;
  answers: Record<string, number>;
}
export interface Game {
  players: Person[];
  host: string;
  settings: Settings;
  step: number;
  phase: Phase;
  deadline: number;
  plan: Round[];
  roundIndex: number;
  pool: string[];
  history: Summary[];
  turn: string;
  tiles: Slot[];
  flips: number[];
  moves: number;
  question: number;
  quiz: Quiz | null;
  bag: string[];
  used: Record<string, number[]>;
}
export function initial(): Game {
  return {
    players: [],
    host: "",
    settings: defaults(),
    step: 0,
    phase: "lobby",
    deadline: 0,
    plan: [],
    roundIndex: 0,
    pool: [],
    history: [],
    turn: "",
    tiles: [],
    flips: [],
    moves: 0,
    question: 0,
    quiz: null,
    bag: [],
    used: {},
  };
}
export interface Catalog {
  hints: Alternatives;
  entries: readonly Language[];
  byId: Map<string, Language>;
}
export function catalog(entries: readonly Language[], hints = alternatives(entries)): Catalog {
  return { entries, hints, byId: new Map(entries.map((d) => [d.id, d])) };
}
function language(data: Catalog, id: string): Language {
  const lang = data.byId.get(id);
  if (!lang) {
    throw new Error(`Missing deck ${id}`);
  }
  return lang;
}
function sample(data: Catalog, card: Card): Sample {
  return at(language(data, card.lang).samples, card.sample);
}
function key(data: Catalog, card: Card): Key {
  const l = language(data, card.lang);
  const s = sample(data, card);
  return {
    text: s.text,
    kind: s.kind,
    name: translate(l.name),
    meaning: translate(s.meaning),
    source: s.source ?? l.source ?? "",
    note: s.note ?? "",
  };
}

export function shuffled<T>(items: readonly T[], rng: Random): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = at(next, i);
    next[i] = at(next, j);
    next[j] = temp;
  }
  return next;
}
function draw(data: Catalog, g: Game, id: string, rng: Random, except = -1): Card {
  const samples = language(data, id).samples;
  const used = g.used[`lang-${id}`] ?? [];
  const indices = samples.map((_, i) => i).filter((i) => i !== except);
  let available = indices.filter((i) => !used.includes(i));
  if (available.length === 0) {
    used.length = 0;
    available = indices;
  }
  // Weight single examples so command tables do not drown out programs.
  const singles = available.filter((i) => {
    const kind = at(samples, i).kind;
    return kind === "program" || kind === "excerpt";
  });
  if (
    singles.length > 0 &&
    available.some((i) => {
      const kind = at(samples, i).kind;
      return kind === "ops" || kind === "programs";
    }) &&
    rng() < 0.48
  ) {
    available = singles;
  }
  const chosen = at(available, Math.floor(rng() * available.length));
  g.used[`lang-${id}`] = [...used, chosen];
  return { lang: id, sample: chosen };
}
const cycle: Style[] = ["identify", "interpret", "memory"];
function plan(s: Settings, rng: Random): Round[] {
  const total = s.mode === "mix" || s.mode === "random" ? s.sets : 1;
  const rounds: Round[] = [];

  for (let i = 0; i < total; i++) {
    const previous = rounds.at(-1)?.style;
    let style: Style;
    if (s.mode === "mix") {
      style = at(cycle, i % cycle.length);
    } else if (s.mode === "random") {
      style = at(
        shuffled(
          cycle.filter((m) => m !== previous),
          rng,
        ),
        0,
      );
    } else {
      style = s.mode;
    }

    let speed: Speed;
    if (s.pace === "alternate") {
      speed = i % 2 === 0 ? "all" : "buzz";
    } else {
      speed = s.pace;
    }
    rounds.push({ style, speed });
  }
  return rounds;
}
function stage(g: Game, phase: Phase, deadline = 0) {
  g.phase = phase;
  g.deadline = deadline;
  g.step++;
}
function round(g: Game): Round {
  return g.plan[g.roundIndex] ?? { style: "memory", speed: "all" };
}
function active(g: Game): Person[] {
  return g.players.filter((p) => p.playing && p.online);
}
function optionList(data: Catalog, g: Game, target: Card, rng: Random): Quiz {
  const item = key(data, target);
  const identify = round(g).style === "identify";
  const correct = identify ? item.name : item.meaning;
  const choices = new Set([correct]);
  const limit = g.settings.choices;
  if (identify) {
    for (const id of shuffled(g.pool, rng)) {
      choices.add(translate(language(data, id).name));
      if (choices.size >= limit) {
        break;
      }
    }
  } else {
    const near = language(data, target.lang).samples;
    const group = family(sample(data, target));
    function add(values: string[]) {
      for (const value of shuffled(values, rng)) {
        if (choices.size >= limit) {
          break;
        }
        choices.add(value);
      }
    }
    add(near.filter((s) => family(s) === group).map((s) => translate(s.meaning)));
    if (choices.size < limit) {
      add(data.hints[group] ?? []);
    }
    // A custom pack may introduce a new group with fewer distinct meanings.
    if (choices.size < limit) {
      add(near.map((s) => translate(s.meaning)));
    }
    if (choices.size < limit) {
      add(Object.values(data.hints).flat());
    }
  }
  const options = shuffled([...choices], rng);
  return { target, options, correct: options.indexOf(correct), answers: {} };
}
function ask(data: Catalog, g: Game, now: number, rng: Random) {
  if (g.bag.length === 0) {
    g.bag = shuffled(g.pool, rng);
  }
  const lang = at(g.bag, g.bag.length - 1);
  g.bag.pop();
  g.question++;
  g.quiz = optionList(data, g, draw(data, g, lang, rng), rng);
  stage(g, "quiz", now + g.settings.seconds * 1000);
}
function startSet(data: Catalog, g: Game, now: number, rng: Random) {
  for (const p of g.players) {
    p.playing = p.online;
    p.gain = 0;
  }
  g.question = 0;
  g.moves = 0;
  g.quiz = null;
  g.bag = [];
  g.tiles = [];
  g.flips = [];
  g.turn = "";
  if (round(g).style !== "memory") {
    ask(data, g, now, rng);
    return;
  }
  const tiles: Slot[] = [];
  for (const id of shuffled(g.pool, rng).slice(0, g.settings.pairs)) {
    const first = draw(data, g, id, rng);
    const second = draw(data, g, id, rng, first.sample);
    tiles.push({ card: first, owner: "" }, { card: second, owner: "" });
  }
  g.tiles = shuffled(tiles, rng);
  const players = active(g);
  g.turn = at(players, g.roundIndex % players.length).id;
  stage(g, "memory", now + g.settings.seconds * 1000);
}
function finishSet(g: Game) {
  g.history.push({
    round: round(g),
    points: g.players.filter((p) => p.playing).map(({ id, name, gain }) => ({ id, name, gain })),
  });
  stage(g, g.roundIndex + 1 === g.plan.length ? "over" : "between");
}
function advanceTurn(g: Game, now: number, keep: boolean) {
  const current = g.players.findIndex((p) => p.id === g.turn);
  for (let i = keep ? 0 : 1; i <= g.players.length; i++) {
    const candidate = at(g.players, (current + i + g.players.length) % g.players.length);
    if (candidate.playing && candidate.online) {
      g.turn = candidate.id;
      break;
    }
  }
  g.flips = [];
  stage(g, "memory", active(g).length > 0 ? now + g.settings.seconds * 1000 : 0);
}
function reward(g: Game, id: string) {
  const p = g.players.find((person) => person.id === id);
  if (p) {
    p.score += 100;
    p.gain += 100;
  }
}
function reveal(g: Game) {
  if (!g.quiz || g.phase !== "quiz") {
    return;
  }
  for (const [id, answer] of Object.entries(g.quiz.answers)) {
    if (answer === g.quiz.correct) {
      reward(g, id);
    }
  }
  stage(g, "reveal");
}
function answered(g: Game): boolean {
  return active(g).length > 0 && active(g).every((p) => g.quiz?.answers[p.id] !== undefined);
}
function flip(g: Game, id: string, index: number, now: number): boolean {
  const tile = g.tiles[index];
  if (g.turn !== id || !tile || tile.owner || g.flips.includes(index)) {
    return false;
  }
  g.flips.push(index);
  if (g.flips.length === 1) {
    stage(g, "memory", now + g.settings.seconds * 1000);
    return true;
  }
  const other = at(g.tiles, at(g.flips, 0));
  g.moves++;
  if (tile.card.lang === other.card.lang) {
    tile.owner = id;
    other.owner = id;
    reward(g, id);
  }
  stage(g, "peek", now + 3000);
  return true;
}
export function tick(g: Game, now: number): boolean {
  if (!g.deadline || now < g.deadline) {
    return false;
  }
  if (g.phase === "quiz") {
    reveal(g);
    return true;
  }
  if (g.phase === "peek") {
    if (g.tiles.every((t) => t.owner)) {
      finishSet(g);
      return true;
    }
    advanceTurn(g, now, Boolean(at(g.tiles, at(g.flips, 0)).owner));
    return true;
  }
  if (g.phase === "memory") {
    advanceTurn(g, now, false);
    return true;
  }
  return false;
}
function choose(g: Game, id: string, index: number, now: number): boolean {
  if (!active(g).some((p) => p.id === id)) {
    return false;
  }
  if (g.phase === "memory") {
    return flip(g, id, index, now);
  }
  const q = g.quiz;
  if (g.phase !== "quiz" || !q || q.answers[id] !== undefined || q.options[index] === undefined) {
    return false;
  }
  q.answers[id] = index;
  if ((round(g).speed === "buzz" && index === q.correct) || answered(g)) {
    reveal(g);
  }
  return true;
}
function selectPool(
  list: readonly Language[],
  size: number,
  shuffle: boolean,
  rng: Random,
): string[] {
  if (shuffle) {
    return shuffled(list, rng)
      .slice(0, size)
      .map((l) => l.id);
  }
  const picked: Language[] = [];
  let i = 0;
  while (i < list.length && picked.length < size) {
    const item = at(list, i);
    if (item.rank === undefined) {
      const focus = item.tags.includes("focus");
      let j = i;
      while (
        j < list.length &&
        at(list, j).rank === undefined &&
        at(list, j).tags.includes("focus") === focus
      ) {
        j++;
      }
      picked.push(...shuffled(list.slice(i, j), rng).slice(0, size - picked.length));
      i = j;
    } else {
      picked.push(item);
      i++;
    }
  }
  return picked.map((l) => l.id);
}
export function act(
  data: Catalog,
  g: Game,
  id: string,
  a: Action,
  now: number,
  rng: Random,
): boolean {
  if (!g.players.some((p) => p.id === id && p.online)) {
    return false;
  }
  if (a.type !== "settings" && (a.step !== g.step || (g.deadline !== 0 && now >= g.deadline))) {
    return false;
  }
  if (a.type === "pick") {
    return choose(g, id, a.index, now);
  }
  if (g.host !== id) {
    return false;
  }
  if (a.type === "settings" && g.phase === "lobby") {
    g.settings = a.settings;
    g.step++;
    return true;
  }
  if (a.type === "reset" && g.phase !== "lobby") {
    const { host, settings, step } = g;
    const players = g.players
      .filter((p) => p.online)
      .map((p) => ({ ...p, score: 0, gain: 0, playing: false }));
    Object.assign(g, initial(), { host, settings, step: step + 1, players });
    return true;
  }
  if (a.type === "start" && g.phase === "lobby") {
    const list = filtered(data.entries, g.settings);
    const size = poolSize(list.length, g.settings);
    if (size < required(g.settings)) {
      return false;
    }
    g.pool = selectPool(list, size, g.settings.shuffle, rng);
    g.plan = plan(g.settings, rng);
    startSet(data, g, now, rng);
    return true;
  }
  if (a.type !== "next") {
    return false;
  }
  if (g.phase === "reveal") {
    if (g.question >= g.settings.questions) {
      finishSet(g);
    } else {
      ask(data, g, now, rng);
    }
    return true;
  }
  if (g.phase === "between") {
    g.roundIndex++;
    startSet(data, g, now, rng);
    return true;
  }
  return false;
}

export function arrive(g: Game, id: string, name: string, now: number) {
  const old = g.players.find((p) => p.id === id);
  if (old) {
    old.online = true;
    old.name = name;
  } else {
    g.players.push({ id, name, playing: false, score: 0, gain: 0, online: true });
  }
  if (!g.players.some((p) => p.online && p.id === g.host)) {
    g.host = id;
  }
  // If every seated player left, let a returning visitor resume the table.
  if (
    active(g).length === 0 &&
    g.phase !== "lobby" &&
    g.phase !== "over" &&
    g.phase !== "between"
  ) {
    const visitor = g.players.find((p) => p.id === id);
    if (visitor) {
      visitor.playing = true;
    }
  }
  if (g.phase === "memory" && !g.deadline) {
    advanceTurn(g, now, true);
  }
}
export function depart(g: Game, id: string, now: number) {
  const p = g.players.find((person) => person.id === id);
  if (!p?.online) {
    return;
  }
  p.online = false;
  if (g.host === id) {
    g.host = g.players.find((person) => person.online)?.id ?? "";
  }
  if (g.phase === "lobby") {
    g.players = g.players.filter((person) => person.online);
  }
  if (g.phase === "memory" && g.turn === id) {
    advanceTurn(g, now, false);
  }
  if (g.phase === "quiz" && answered(g)) {
    reveal(g);
  }
  if (
    active(g).length === 0 &&
    g.host &&
    g.phase !== "lobby" &&
    g.phase !== "between" &&
    g.phase !== "over"
  ) {
    const host = g.players.find((person) => person.id === g.host);
    if (host) {
      host.playing = true;
    }
    if (g.phase === "memory") {
      advanceTurn(g, now, true);
    }
  }
}
export function view(data: Catalog, g: Game, now: number): Snapshot {
  const revealQuiz = g.phase === "reveal" || g.phase === "between" || g.phase === "over";
  const q = g.quiz;
  const players = g.players.map((p) => ({
    ...p,
    answered: q?.answers[p.id] !== undefined,
    choice: revealQuiz ? (q?.answers[p.id] ?? null) : null,
  }));
  const tiles = g.tiles.map((t, i) => {
    if (!(t.owner || g.flips.includes(i))) {
      return { owner: "", front: null, solution: null };
    }
    const info = key(data, t.card);
    return {
      front: { text: info.text, kind: info.kind },
      owner: t.owner,
      solution: t.owner ? info : null,
    };
  });
  return {
    settings: g.settings,
    players,
    host: g.host,
    phase: g.phase,
    round: round(g),
    deadline: g.deadline,
    now,
    step: g.step,
    size: g.pool.length,
    set: g.roundIndex + 1,
    total: g.plan.length,
    question: g.question,
    turn: g.turn,
    tiles,
    flips: g.flips,
    moves: g.moves,
    history: g.history,
    quiz: q
      ? {
          language:
            round(g).style === "interpret" ? translate(language(data, q.target.lang).name) : null,
          front: { text: sample(data, q.target).text, kind: sample(data, q.target).kind },
          options: q.options,
          solution: revealQuiz ? key(data, q.target) : null,
          correct: revealQuiz ? q.correct : null,
        }
      : null,
  };
}
