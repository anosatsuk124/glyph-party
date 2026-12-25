// biome-ignore lint/correctness/noUnresolvedImports: This built-in module is supplied by workerd.
import { DurableObject } from "cloudflare:workers";
import raw from "../generated/deck.txt";
import manifest from "../generated/manifest.txt";
import { at, isRecord } from "../shared/content.ts";
import { action, type Message, roomPattern } from "../shared/game.ts";
import {
  act,
  arrive,
  type Catalog,
  catalog,
  depart,
  type Game,
  initial,
  tick,
  view,
} from "./engine.ts";
import { unpack } from "./pack.ts";

interface Env {
  ROOMS: DurableObjectNamespace<Room>;
}
interface RecordState {
  game: Game;
  expires: number;
  tickets: Record<string, string>;
}
// biome-ignore lint/security/noSecrets: Public invite-code alphabet, with ambiguous glyphs removed.
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const lifetime = 6 * 60 * 60 * 1000;
const session = /^p\.[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/u;
const disallowed = /[\p{Cc}\p{Cf}]/u;
const roomPath = /^\/api\/rooms\/([A-Z2-9]{8})$/u;
const stateKey = "game-v1";
let catalogCache: Catalog | undefined;
function data(): Catalog {
  if (!catalogCache) {
    const { entries, hints } = unpack(manifest, raw);
    catalogCache = catalog(entries, hints);
  }
  return catalogCache;
}
function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (n) => alphabet.charAt(n % alphabet.length)).join("");
}
function fail(status: number) {
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}
function send(socket: WebSocket, msg: Message) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(msg));
  }
}

export class Room extends DurableObject<Env> {
  private read(): RecordState | undefined {
    return this.ctx.storage.kv.get<RecordState>(stateKey);
  }
  private async save(record: RecordState, interactive = true) {
    if (interactive) {
      record.expires = Date.now() + lifetime;
    }
    const wake = Math.min(record.expires, record.game.deadline || record.expires);
    this.ctx.storage.kv.put(stateKey, record);
    await this.ctx.storage.setAlarm(wake);
  }
  private broadcast(g: Game) {
    const message: Message = { type: "state", state: view(data(), g, Date.now()) };
    const frame = JSON.stringify(message);
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.readyState === WebSocket.OPEN) {
        try {
          socket.send(frame);
        } catch {
          socket.close(1011, "delivery failed");
        }
      }
    }
  }
  private async commit(record: RecordState, interactive = true) {
    await this.save(record, interactive);
    this.broadcast(record.game);
  }
  override async fetch(request: Request): Promise<Response> {
    const record = this.read();
    if (request.method === "POST") {
      if (record) {
        return fail(409);
      }
      await this.save({ game: initial(), expires: 0, tickets: {} });
      return fail(201);
    }
    if (!record || record.expires <= Date.now()) {
      return fail(404);
    }
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return fail(204);
    }
    const protocols =
      request.headers
        .get("Sec-WebSocket-Protocol")
        ?.split(",")
        .map((p) => p.trim()) ?? [];
    const ticket = protocols[1];
    const name = new URL(request.url).searchParams.get("name")?.trim() ?? "";
    if (
      !(ticket && session.test(ticket)) ||
      protocols[0] !== "glyph-v1" ||
      !name ||
      Array.from(name).length > 18 ||
      disallowed.test(name)
    ) {
      return fail(400);
    }
    const id = record.tickets[ticket] ?? crypto.randomUUID();
    record.tickets[ticket] = id;
    for (const old of this.ctx.getWebSockets(id)) {
      old.close(4001, "session moved");
    }
    const pair = new WebSocketPair();
    const client = pair[0];
    const socket = pair[1];
    this.ctx.acceptWebSocket(socket, [id]);
    const now = Date.now();
    tick(record.game, now);
    arrive(record.game, id, name, now);
    send(socket, { type: "hello", id });
    await this.commit(record);
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { "Sec-WebSocket-Protocol": "glyph-v1" },
    });
  }
  override async webSocketMessage(
    socket: WebSocket,
    rawMessage: string | ArrayBuffer,
  ): Promise<void> {
    if (typeof rawMessage !== "string" || rawMessage.length > 4096) {
      socket.close(1009, "bad size");
      return;
    }
    const id = this.ctx.getTags(socket)[0];
    const record = this.read();
    if (!(id && record) || record.expires <= Date.now()) {
      socket.close(4004, "expired");
      return;
    }
    if (socket.readyState !== WebSocket.OPEN) {
      return;
    }
    const now = Date.now();
    if (tick(record.game, now)) {
      await this.commit(record, false);
      return;
    }
    const rate: unknown = socket.deserializeAttachment();
    const start = isRecord(rate) && typeof rate["since"] === "number" ? rate["since"] : 0;
    const count = isRecord(rate) && typeof rate["count"] === "number" ? rate["count"] : 0;
    if (now - start < 1000 && count >= 24) {
      socket.close(4008, "slow down");
      return;
    }
    socket.serializeAttachment(
      now - start < 1000 ? { since: start, count: count + 1 } : { since: now, count: 1 },
    );
    let json: unknown;
    try {
      json = JSON.parse(rawMessage);
    } catch {
      send(socket, { type: "error", code: "message" });
      return;
    }
    const parsed = action(json);
    if (!(parsed && act(data(), record.game, id, parsed, now, Math.random))) {
      send(socket, { type: "error", code: "invalid" });
      return;
    }
    if (parsed.type === "reset") {
      prune(record);
    }
    await this.commit(record);
  }
  override async webSocketClose(socket: WebSocket): Promise<void> {
    const id = this.ctx.getTags(socket)[0];
    if (
      !id ||
      this.ctx.getWebSockets(id).some((s) => s !== socket && s.readyState === WebSocket.OPEN)
    ) {
      return;
    }
    const record = this.read();
    if (!record) {
      return;
    }
    tick(record.game, Date.now());
    depart(record.game, id, Date.now());
    if (record.game.phase === "lobby") {
      prune(record);
    }
    await this.commit(record, false);
  }
  override async webSocketError(socket: WebSocket): Promise<void> {
    await this.webSocketClose(socket);
  }
  override async alarm(): Promise<void> {
    const record = this.read();
    if (!record) {
      return;
    }
    if (Date.now() >= record.expires) {
      for (const socket of this.ctx.getWebSockets()) {
        socket.close(4004, "expired");
      }
      this.ctx.storage.kv.delete(stateKey);
      return;
    }
    tick(record.game, Date.now());
    await this.commit(record, false);
  }
}
function prune(record: RecordState) {
  const present = new Set(record.game.players.map((p) => p.id));
  record.tickets = Object.fromEntries(
    Object.entries(record.tickets).filter(([, id]) => present.has(id)),
  );
}
function room(env: Env, code: string) {
  return env.ROOMS.get(env.ROOMS.idFromName(code));
}
function sameSite(request: Request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}
async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (!sameSite(request)) {
    return fail(403);
  }
  if (url.pathname === "/api/rooms" && request.method === "POST") {
    const code = randomCode();
    const result = await room(env, code).fetch(request);
    if (!result.ok) {
      return fail(503);
    }
    return Response.json({ code }, { status: 201, headers: { "Cache-Control": "no-store" } });
  }
  const path = roomPath.exec(url.pathname);
  if (!path || request.method !== "GET") {
    return fail(404);
  }
  const code = at(path, 1);
  if (!roomPattern.test(code)) {
    return fail(404);
  }
  return room(env, code).fetch(request);
}
// biome-ignore lint/style/noDefaultExport: Module Workers require a default entrypoint.
export default { fetch: handle } satisfies ExportedHandler<Env>;
