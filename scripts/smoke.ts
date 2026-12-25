import assert from "node:assert/strict";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { at, isRecord } from "../shared/content.ts";
import { defaults, type Message, roomPattern, type Snapshot } from "../shared/game.ts";

const root = process.env["BASE_URL"] ?? "http://127.0.0.1:8787";
async function create() {
  const response = await fetch(`${root}/api/rooms`, { method: "POST" });
  assert.equal(response.status, 201);
  const body: unknown = await response.json();
  assert(isRecord(body) && typeof body["code"] === "string" && roomPattern.test(body["code"]));
  return body["code"];
}
function connect(invite: string, i: number, ticket: string = crypto.randomUUID()) {
  const url = new URL(`/api/rooms/${invite}`, root);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("name", `テスト${i}`);
  const socket = new WebSocket(url, ["glyph-v1", `p.${ticket}`]);
  const client = { id: "", ticket, socket, state: null as Snapshot | null, errors: 0 };
  socket.addEventListener("message", (evt) => {
    const packet: Message = JSON.parse(String(evt.data));
    if (packet.type === "hello") {
      client.id = packet.id;
    }
    if (packet.type === "state") {
      client.state = packet.state;
    }
    if (packet.type === "error") {
      client.errors++;
    }
  });
  return client;
}
async function wait(label: string, fn: () => boolean) {
  const limit = Date.now() + 15_000;
  while (!fn()) {
    if (Date.now() > limit) {
      throw new Error(`Timeout: ${label}`);
    }
    // biome-ignore lint/performance/noAwaitInLoops: The next state depends on asynchronous WebSocket delivery.
    await delay(20);
  }
}
const code = await create();
const host = connect(code, 0);
await wait("first player", () => Boolean(host.state));
const visitors = Array.from({ length: 11 }, (_, i) => connect(code, i + 1));
const peers = [host, ...visitors];
const visitor = at(visitors, 0);
const side = connect(await create(), 99);
await wait(
  "12 participants",
  () => peers.every((p) => p.state?.players.length === 12) && side.state?.players.length === 1,
);
assert.equal(host.state?.host, host.id);
visitor.socket.send(JSON.stringify({ type: "start", step: visitor.state?.step }));
await wait("host required", () => visitor.errors > 0);
host.socket.send(
  JSON.stringify({
    type: "settings",
    settings: { ...defaults(), mode: "identify", cap: 0, questions: 1 },
  }),
);
await wait("settings", () => host.state?.settings.mode === "identify");
host.socket.send(JSON.stringify({ type: "start", step: host.state?.step }));
await wait("quiz", () => peers.every((p) => p.state?.phase === "quiz"));
for (const p of peers) {
  assert(p.state?.quiz && p.state.quiz.correct === null && p.state.quiz.solution === null);
  p.socket.send(JSON.stringify({ type: "pick", step: p.state.step, index: 0 }));
}
await wait("reveal", () => peers.every((p) => p.state?.phase === "reveal"));
assert(host.state?.quiz?.solution);
assert.deepEqual(host.state.quiz, visitor.state?.quiz);
assert.equal(side.state?.players.length, 1);
const backupId = visitor.id;
visitor.socket.close();
await wait(
  "departure",
  () => host.state?.players.some((p) => p.id === backupId && !p.online) ?? false,
);
const again = connect(code, 1, visitor.ticket);
await wait("rejoin", () => again.id === backupId && again.state?.phase === "reveal");
host.socket.send(JSON.stringify({ type: "next", step: host.state.step }));
await wait("result", () => again.state?.phase === "over");
host.socket.send(JSON.stringify({ type: "reset", step: host.state?.step }));
await wait("lobby", () => host.state?.phase === "lobby");
host.socket.send(JSON.stringify({ type: "settings", settings: defaults() }));
await wait("change mode", () => host.state?.settings.mode === "memory");
host.socket.send(JSON.stringify({ type: "start", step: host.state?.step }));
await wait("board", () => host.state?.tiles.length === 10);
assert(host.state?.tiles.every((t) => t.front === null));
for (const index of [0, 1]) {
  host.socket.send(JSON.stringify({ type: "pick", step: host.state.step, index }));
  // biome-ignore lint/performance/noAwaitInLoops: Each flip has a server-assigned step.
  await wait("flip", () => host.state?.flips.length === index + 1);
}
await wait("Durable Object alarm", () => host.state?.phase === "memory" && host.state.moves === 1);
host.socket.close();
await wait("new host", () => Boolean(again.state?.host && again.state.host !== host.id));
for (const p of [...visitors, again, side]) {
  p.socket.close();
}
process.stdout.write(
  "PASS: 12 clients, isolated room, protected host, hidden answers, reconnect, score, reset, alarm and host transfer\n",
);
