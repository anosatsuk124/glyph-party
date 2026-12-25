import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { render } from "solid-js/web";
import { Dialog, Home } from "./Home.tsx";
import { Icon } from "./Icons.tsx";
import { t } from "./ja.ts";
import { Lobby, type Scene } from "./Lobby.tsx";
import { MatchView, Players } from "./Match.tsx";
import { useRoom } from "./session.ts";
import { isSoundEnabled, play, toggleSound, unlockAudio } from "./sound.ts";
import "./fonts.css";
import "./theme.css";

function Room(p: Scene) {
  const [manual, setManual] = createSignal("");
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      play("tap");
      p.room.notify(t.copied);
    } catch {
      setManual(text);
    }
  }
  return (
    <main class="room">
      <aside>
        <div class="panel invite">
          <div class="line-head">
            <h3>
              <Icon name="ticket" />
              {t.code}
            </h3>
            <button
              class="link-btn"
              type="button"
              onClick={() => {
                // biome-ignore lint/suspicious/noAlert: Confirm an intentional disconnect.
                if (globalThis.confirm(t.leaving)) {
                  p.room.home();
                }
              }}
            >
              {t.leave}
            </button>
          </div>
          <div class="room-code">
            <button type="button" title={t.copyCode} onClick={() => copy(p.room.code())}>
              {p.room.code()}
              <Icon name="copy" size={17} />
            </button>
            <button class="secondary" type="button" onClick={() => copy(p.room.url())}>
              <Icon name="link" size={19} />
              {t.copy}
            </button>
          </div>
          <Show when={manual()}>
            <input
              class="manual"
              aria-label={t.invite}
              readonly={true}
              value={manual()}
              onFocus={(e) => e.currentTarget.select()}
            />
          </Show>
          <Players {...p} />
        </div>
      </aside>
      <Show when={p.state.phase === "lobby"} fallback={<MatchView {...p} />}>
        <Lobby {...p} />
      </Show>
    </main>
  );
}
function App() {
  const room = useRoom();
  const [modal, setModal] = createSignal<"book" | "guide" | null>(null);
  onMount(() => {
    globalThis.addEventListener("pointerdown", unlockAudio, { passive: true });
    globalThis.addEventListener("keydown", unlockAudio, { passive: true });
    onCleanup(() => {
      globalThis.removeEventListener("pointerdown", unlockAudio);
      globalThis.removeEventListener("keydown", unlockAudio);
    });
  });
  return (
    <>
      <header>
        <div class="brand">
          <img src="/badge.svg" alt="" width="43" height="43" />
          <span>
            GLYPH<span> PARTY</span>
          </span>
        </div>
        <nav>
          <button
            class="plain sound-btn"
            type="button"
            aria-pressed={isSoundEnabled()}
            aria-label={isSoundEnabled() ? t.soundOn : t.soundOff}
            title={isSoundEnabled() ? t.soundOn : t.soundOff}
            onClick={() => toggleSound()}
          >
            <Icon name={isSoundEnabled() ? "sound" : "mute"} />
          </button>
          <button
            class="plain"
            type="button"
            onClick={() => {
              play("tap");
              setModal("book");
            }}
          >
            <Icon name="book" />
            {t.book}
          </button>
          <button
            class="plain"
            type="button"
            onClick={() => {
              play("tap");
              setModal("guide");
            }}
          >
            <Icon name="help" />
            {t.play}
          </button>
        </nav>
      </header>
      <Show when={room.state()} fallback={<Home room={room} />}>
        {(state) => <Room room={room} state={state()} />}
      </Show>
      <Show when={modal()}>
        <Dialog book={modal() === "book"} close={() => setModal(null)} />
      </Show>
      <Show when={room.notice() || room.status() === "retry"}>
        <div role="status" class="toast">
          {room.notice() || t.retry}
        </div>
      </Show>
    </>
  );
}
const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing mount point");
}
render(App, root);
