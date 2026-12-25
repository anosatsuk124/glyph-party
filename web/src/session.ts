import { createSignal, onCleanup, onMount } from "solid-js";
import { at, isRecord } from "../../shared/content.ts";
import {
  type Action,
  defaults,
  type Message,
  type Mode,
  roomPattern,
  type Snapshot,
} from "../../shared/game.ts";
import { transitionSound } from "../../shared/sound.ts";
import { nicknames, t } from "./ja.ts";
import { play } from "./sound.ts";

export function guest() {
  const number = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  return at(nicknames, number % nicknames.length) + String((Math.floor(number / 100) % 90) + 10);
}
const separator = /[\s-]+/gu;
const invitePath = /^\/r\/([A-Z0-9]{8})\/?$/iu;
const unsafeName = /[\p{Cc}\p{Cf}]/u;
export function parseInvitation(input: string) {
  const raw = input.trim().split("/").filter(Boolean).at(-1) ?? "";
  return raw.toUpperCase().replace(separator, "");
}
export function useRoom() {
  const invited = invitePath.exec(location.pathname)?.[1]?.toUpperCase() ?? "";
  const [nick, setNick] = createSignal(localStorage.getItem("glyph-nick") ?? guest());
  const [code, setCode] = createSignal(invited);
  const [mode, setMode] = createSignal<Mode>("memory");
  const [state, setState] = createSignal<Snapshot>();
  const [me, setMe] = createSignal("");
  const [status, setStatus] = createSignal<"home" | "wait" | "ready" | "retry">("home");
  const [notice, setNotice] = createSignal("");
  let current: WebSocket | undefined;
  let confirmed: Snapshot | undefined;
  let reconnect = 0;
  let generation = 0;
  let timer = 0;
  let attempts = 0;
  const notify = (message: string) => {
    setNotice(message);
    globalThis.clearTimeout(timer);
    timer = globalThis.setTimeout(() => setNotice(""), 4100);
  };
  const url = () => `${location.origin}/r/${code()}`;
  const owner = () => Boolean(me() && me() === state()?.host);
  function send(a: Action) {
    if (current?.readyState === WebSocket.OPEN) {
      current.send(JSON.stringify(a));
      // Socket messages are ordered. Apply a host edit immediately, even before the echo.
      const room = state();
      if (a.type === "settings" && room?.phase === "lobby" && owner()) {
        setState({ ...room, settings: a.settings, step: room.step + 1 });
      }
    }
  }
  function stop() {
    generation++;
    globalThis.clearTimeout(reconnect);
    current?.close(1000);
    current = undefined;
  }
  function home() {
    stop();
    setState(undefined);
    setStatus("home");
    setCode("");
    setMe("");
    history.replaceState(null, "", "/");
    globalThis.scrollTo(0, 0);
  }
  function connect(id: string, secret: string, first: boolean) {
    const no = generation;
    const target = new URL(`/api/rooms/${id}`, location.origin);
    target.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    target.searchParams.set("name", nick().trim());
    const socket = new WebSocket(target, ["glyph-v1", `p.${secret}`]);
    current = socket;
    let prepare = first;
    confirmed = undefined;
    socket.onmessage = (event: MessageEvent<string>) => {
      if (no !== generation || socket !== current) {
        return;
      }
      const packet: Message = JSON.parse(event.data);
      if (packet.type === "error") {
        if (confirmed) {
          setState(confirmed);
        }
        notify(t.invalid);
        return;
      }
      if (packet.type === "hello") {
        setMe(packet.id);
        return;
      }
      if (packet.type !== "state") {
        return;
      }
      const prev = confirmed;
      const s = packet.state;
      const predicted = state();
      const local =
        confirmed &&
        predicted?.phase === "lobby" &&
        s.phase === "lobby" &&
        s.host === me() &&
        s.step < predicted.step
          ? predicted
          : undefined;
      confirmed = s;
      if (prev) {
        const sfx = transitionSound(prev, s, me());
        if (sfx) {
          play(sfx);
        }
      }
      if (
        s.phase !== state()?.phase &&
        (s.phase === "quiz" ||
          (s.phase === "memory" && s.moves === 0 && s.flips.length === 0) ||
          s.phase === "over" ||
          s.phase === "lobby" ||
          s.phase === "between")
      ) {
        globalThis.scrollTo(0, 0);
      }
      setState(local ? { ...s, settings: local.settings, step: local.step } : s);
      setStatus("ready");
      attempts = 0;
      if (prepare && owner() && s.phase === "lobby") {
        prepare = false;
        const multi = mode() === "mix" || mode() === "random";
        send({
          type: "settings",
          settings: {
            ...defaults(),
            mode: mode(),
            pace: multi ? "alternate" : "all",
            shuffle: mode() === "random",
          },
        });
      }
    };
    socket.onclose = (event) => {
      if (no !== generation || socket !== current) {
        return;
      }
      if (event.code === 4001 || event.code === 4004 || event.code === 4008 || attempts >= 5) {
        home();
        notify(event.code === 4001 ? t.moved : t.closed);
        return;
      }
      setStatus("retry");
      reconnect = globalThis.setTimeout(
        () => connect(id, secret, false),
        Math.min(8000, 600 * 2 ** attempts),
      );
      attempts++;
    };
  }
  async function enter(create: boolean) {
    if (status() !== "home") {
      return;
    }
    const name = nick().trim();
    if (!name || [...name].length > 18 || unsafeName.test(name)) {
      notify(t.badName);
      return;
    }
    let id = parseInvitation(code());
    if (!(create || roomPattern.test(id))) {
      notify(t.badCode);
      return;
    }
    setStatus("wait");
    setNotice("");
    const no = generation;
    try {
      if (create) {
        const res = await fetch("/api/rooms", { method: "POST" });
        const json: unknown = await res.json();
        if (
          !(res.ok && isRecord(json)) ||
          typeof json["code"] !== "string" ||
          !roomPattern.test(json["code"])
        ) {
          throw new Error(t.error);
        }
        id = json["code"];
      } else {
        const res = await fetch(`/api/rooms/${id}`, { cache: "no-store" });
        if (!res.ok) {
          throw new Error(t.missing);
        }
      }
      if (no !== generation) {
        return;
      }
      setCode(id);
      const secret = sessionStorage.getItem(`glyph-${id}`) ?? crypto.randomUUID();
      sessionStorage.setItem(`glyph-${id}`, secret);
      localStorage.setItem("glyph-nick", name);
      history.replaceState(null, "", `/r/${id}`);
      attempts = 0;
      connect(id, secret, create);
    } catch (error) {
      if (no !== generation) {
        return;
      }
      setStatus("home");
      notify(error instanceof Error && error.message === t.missing ? t.missing : t.error);
    }
  }
  onMount(() => {
    if (invited && sessionStorage.getItem(`glyph-${invited}`)) {
      enter(false).catch(() => notify(t.error));
    }
  });
  onCleanup(() => {
    stop();
    globalThis.clearTimeout(timer);
  });
  return {
    code,
    setCode,
    nick,
    setNick,
    mode,
    setMode,
    state,
    me,
    notice,
    notify,
    owner,
    enter,
    home,
    status,
    send,
    url,
  };
}
export type RoomSession = ReturnType<typeof useRoom>;
