import type { Snapshot } from "./game.ts";

export type SoundEffect =
  | "tap"
  | "flip"
  | "pick"
  | "correct"
  | "wrong"
  | "timeout"
  | "pair"
  | "miss"
  | "tick"
  | "start"
  | "setEnd"
  | "finish"
  | "join";

export function transitionSound(prev: Snapshot, next: Snapshot, me: string): SoundEffect | null {
  if (prev.phase === "lobby" && next.phase === "lobby") {
    if (next.players.length > prev.players.length) {
      return "join";
    }
    return null;
  }
  if (
    (prev.phase === "lobby" || prev.phase === "between") &&
    (next.phase === "memory" || next.phase === "quiz")
  ) {
    return "start";
  }
  if (prev.phase !== "over" && next.phase === "over") {
    return "finish";
  }
  if (prev.phase !== "between" && next.phase === "between") {
    return "setEnd";
  }
  if (prev.phase === "reveal" && next.phase === "quiz") {
    return "flip";
  }
  if (next.phase === "memory" && next.flips.length > prev.flips.length) {
    return "flip";
  }
  if (prev.phase !== "peek" && next.phase === "peek") {
    const matched = next.flips.length > 0 && next.flips.every((i) => Boolean(next.tiles[i]?.owner));
    return matched ? "pair" : "miss";
  }
  if (prev.phase === "quiz" && next.phase === "reveal") {
    const self = next.players.find((p) => p.id === me);
    if (!self?.playing) {
      return "pick";
    }
    if (self.choice === next.quiz?.correct) {
      return "correct";
    }
    return self.choice === null ? "timeout" : "wrong";
  }
  if (prev.phase === "quiz" && next.phase === "quiz") {
    const before = prev.players.find((p) => p.id === me);
    const after = next.players.find((p) => p.id === me);
    if (before && after && !before.answered && after.answered) {
      return next.round.speed === "buzz" ? "wrong" : "pick";
    }
  }
  return null;
}
