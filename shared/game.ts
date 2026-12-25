import labels from "../decks/tags.json" with { type: "json" };
import { isRecord, type Kind, type Listing, type Localized, member } from "./content.ts";

export const modes = ["memory", "identify", "interpret", "mix", "random"] as const;
export const paces = ["all", "buzz", "alternate"] as const;
export const caps = [5, 10, 30, 100, 300, 1000, 2000, 0] as const;
export const durations = [10, 20, 30, 45, 60, 90] as const;
export const tagNames: Readonly<Record<string, Localized>> = labels;
export type Mode = (typeof modes)[number];
export type Pace = (typeof paces)[number];
export type Style = Exclude<Mode, "mix" | "random">;
export type Speed = Exclude<Pace, "alternate">;
export interface Settings {
  mode: Mode;
  pace: Pace;
  cap: number;
  shuffle: boolean;
  tags: string[];
  intersect: boolean;
  choices: number;
  pairs: number;
  questions: number;
  sets: number;
  seconds: number;
}
export function defaults(): Settings {
  return {
    mode: "memory",
    pace: "all",
    cap: 5,
    shuffle: false,
    tags: [],
    intersect: false,
    choices: 4,
    pairs: 5,
    questions: 5,
    sets: 3,
    seconds: 30,
  };
}
function within(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}
function validTags(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= Object.keys(labels).length &&
    new Set(value).size === value.length &&
    value.every((tag: unknown) => typeof tag === "string" && Object.hasOwn(labels, tag))
  );
}
export function settings(x: unknown): Settings | null {
  if (!isRecord(x)) {
    return null;
  }
  const { mode, pace, cap, shuffle, tags, intersect, choices, pairs, questions, sets, seconds } = x;
  if (
    !(
      member(modes, mode) &&
      member(paces, pace) &&
      member(caps, cap) &&
      typeof shuffle === "boolean" &&
      validTags(tags) &&
      typeof intersect === "boolean" &&
      within(choices, 2, 10) &&
      within(pairs, 2, 12) &&
      within(questions, 1, 30) &&
      within(sets, 1, 12) &&
      member(durations, seconds)
    )
  ) {
    return null;
  }
  if (mode === "mix" && sets < 2) {
    return null;
  }
  return { mode, pace, cap, shuffle, tags, intersect, choices, pairs, questions, sets, seconds };
}
export function filtered<T extends Listing>(all: readonly T[], s: Settings): readonly T[] {
  if (s.tags.length === 0) {
    return all;
  }
  return all.filter((item) =>
    s.intersect
      ? s.tags.every((t) => item.tags.includes(t))
      : s.tags.some((t) => item.tags.includes(t)),
  );
}
export function poolSize(length: number, s: Settings): number {
  return Math.min(length, s.cap || length);
}
export function required(s: Settings): number {
  if (s.mode === "interpret") {
    return 1;
  }
  if (s.mode === "memory") {
    return s.pairs;
  }
  if (s.mode === "identify") {
    return s.choices;
  }
  return Math.max(s.pairs, s.choices);
}
export type Action =
  | { type: "settings"; settings: Settings }
  | { type: "start" | "next" | "reset"; step: number }
  | { type: "pick"; index: number; step: number };
export function action(raw: unknown): Action | null {
  if (!isRecord(raw)) {
    return null;
  }
  const { type, index, step } = raw;
  if (type === "settings") {
    const parsed = settings(raw["settings"]);
    return parsed ? { type, settings: parsed } : null;
  }
  if (!within(step, 0, Number.MAX_SAFE_INTEGER)) {
    return null;
  }
  if (type === "start" || type === "next" || type === "reset") {
    return { type, step };
  }
  if (type === "pick" && within(index, 0, 23)) {
    return { type, index, step };
  }
  return null;
}
export type Phase = "lobby" | "memory" | "peek" | "quiz" | "reveal" | "between" | "over";
export interface Round {
  style: Style;
  speed: Speed;
}
export interface Face {
  text: string;
  kind: Kind;
}
export interface Key extends Face {
  name: string;
  meaning: string;
  source: string;
  note: string;
}
export interface Tile {
  front: Face | null;
  owner: string;
  solution: Key | null;
}
export interface Person {
  id: string;
  name: string;
  online: boolean;
  score: number;
  gain: number;
  playing: boolean;
}
export interface PublicPlayer extends Person {
  answered: boolean;
  choice: number | null;
}
export interface PublicQuiz {
  language: string | null;
  front: Face;
  options: string[];
  solution: Key | null;
  correct: number | null;
}
export interface Summary {
  round: Round;
  points: { name: string; id: string; gain: number }[];
}
export interface Snapshot {
  settings: Settings;
  players: PublicPlayer[];
  host: string;
  phase: Phase;
  round: Round;
  deadline: number;
  now: number;
  step: number;
  size: number;
  set: number;
  total: number;
  question: number;
  turn: string;
  tiles: Tile[];
  flips: number[];
  quiz: PublicQuiz | null;
  history: Summary[];
  moves: number;
}
export type Message =
  | { type: "hello"; id: string }
  | { type: "state"; state: Snapshot }
  | { type: "error"; code: string };
export const roomPattern = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/u;
