import { createMemo, createSignal, For, onMount, Show } from "solid-js";
import { translate } from "../../shared/content.ts";
import { tagNames } from "../../shared/game.ts";
import { catalog, formatted, patternCount, tagName } from "./catalog.ts";
import { Icon, Modes } from "./Icons.tsx";
import { modesJa, t } from "./ja.ts";
import { Party } from "./Party.tsx";
import { guest, type RoomSession } from "./session.ts";
import { play } from "./sound.ts";
export function Home(p: { room: RoomSession }) {
  const r = p.room;
  const invited = () => Boolean(location.pathname !== "/" && r.code().length > 0);
  const busy = () => r.status() !== "home";
  return (
    <main class="home">
      <section class="hero frame">
        <div class="hero-left">
          <div class="eyebrow">
            <Icon name="star" size={16} />
            <span>
              {formatted(catalog.length)} {t.languagesUnit}　×　{formatted(patternCount)}{" "}
              {t.patterns}
            </span>
            <Icon name="star" size={16} />
          </div>
          <h1>
            {t.title}
            <span>{t.titleEnd}</span>
          </h1>
          <p>{t.tagline}</p>
          <Party />
        </div>
        <form
          class="start frame"
          onSubmit={(event) => {
            event.preventDefault();
            return r.enter(!r.code().trim());
          }}
        >
          <div class="name-row">
            <label for="nick">
              <Icon name="user" />
              {t.name}
            </label>
            <small>{t.maxName}</small>
          </div>
          <div class="input-row">
            <input
              id="nick"
              value={r.nick()}
              autocomplete="nickname"
              maxlength={18}
              onInput={(e) => r.setNick(e.currentTarget.value)}
            />
            <button
              class="dice"
              type="button"
              title={t.dice}
              aria-label={t.dice}
              onClick={() => {
                play("tap");
                r.setNick(guest());
              }}
            >
              <Icon name="dice" size={25} />
            </button>
          </div>
          <Show when={!invited()} fallback={<p class="welcome">{t.invited}</p>}>
            <button
              class="primary create"
              type="button"
              onClick={() => r.enter(true)}
              disabled={busy()}
            >
              <Icon name="plus" size={26} />
              {busy() ? t.creating : t.newRoom}
              <Icon name="arrow" size={24} />
            </button>
            <div class="note">
              <span class="green-dot" />
              {t.newHint}
            </div>
            <div class="or">{t.another}</div>
          </Show>
          <label for="entry">
            <Icon name="ticket" />
            {t.code}
          </label>
          <div class="invite-row">
            <input
              id="entry"
              placeholder={t.codeHint}
              value={r.code()}
              onInput={(e) => r.setCode(e.currentTarget.value)}
              autocomplete="off"
              autocapitalize="characters"
            />
            <button class="secondary" type="submit" disabled={busy() || !r.code().trim()}>
              {t.join}
              <Icon name="arrow" size={18} />
            </button>
          </div>
          <Show when={invited()}>
            <button class="link-btn" type="button" onClick={r.home}>
              <Icon name="back" />
              {t.home}
            </button>
          </Show>
        </form>
      </section>
      <section class="mode-section">
        <div class="line-head">
          <h2>
            <span class="mark" />
            {t.pickMode}
          </h2>
          <small>{t.modesSub}</small>
        </div>
        <Modes
          mode={r.mode()}
          onChange={(m) => {
            play("tap");
            r.setMode(m);
          }}
        />
        <div class="mode-info">
          <Icon name="help" size={18} />
          <span>{modesJa[r.mode()].help}</span>
        </div>
      </section>
    </main>
  );
}
function Guide() {
  return (
    <div class="guide">
      <h3>{t.guide1}</h3>
      <p>{t.roomTip}</p>
      <For each={Object.values(modesJa)}>
        {(m) => (
          <section>
            <h4>{m.title}</h4>
            <p>{m.help}</p>
          </section>
        )}
      </For>
      <h3>{t.guide2}</h3>
      <p>{t.rules}</p>
      <p>
        <b>{t.fast}</b>
      </p>
      <p>{t.together}</p>
      <p>{t.alt}</p>
      <h3>{t.guide3}</h3>
      <p>{t.archiveTip}</p>
      <details>
        <summary>{t.credits}</summary>
        <ul>
          <li>
            <a href="/LICENSE.txt" target="_blank" rel="noreferrer">
              Glyph Party (AGPL-3.0)
            </a>
            {" / "}
            <a href="https://github.com/anosatsuk124/glyph-party" target="_blank" rel="noreferrer">
              GitHub
            </a>
          </li>
          <li>
            <a href="https://esolangs.org/wiki/Esolang:Copyrights" target="_blank" rel="noreferrer">
              Esolang wiki (CC0)
            </a>
          </li>
          <li>
            <a href="/SAMPLE-LICENSE.txt" target="_blank" rel="noreferrer">
              Sample Programs (MIT)
            </a>
          </li>
          <li>
            <a href="/CC-BY-4.0.txt" target="_blank" rel="noreferrer">
              Lexibank² / IDS / Glottolog / WALS / Grambank (CC-BY-4.0)
            </a>
          </li>
          <li>
            <a href="/OFL-heading.txt" target="_blank" rel="noreferrer">
              Dela Gothic One (OFL)
            </a>
          </li>
          <li>
            <a href="/OFL-rounded.txt" target="_blank" rel="noreferrer">
              M PLUS Rounded 1c (OFL)
            </a>
          </li>
          <li>
            <a href="/OFL-zenmaru.txt" target="_blank" rel="noreferrer">
              Zen Maru Gothic (OFL)
            </a>
          </li>
          <li>
            <a href="/OFL-noto.txt" target="_blank" rel="noreferrer">
              Noto Sans (OFL)
            </a>
          </li>
        </ul>
      </details>
    </div>
  );
}
function Library() {
  const [search, setSearch] = createSignal("");
  const [tag, setTag] = createSignal("");
  const [limit, setLimit] = createSignal(50);
  const list = createMemo(() =>
    catalog.filter(
      (l) =>
        (!tag() || l.tags.includes(tag())) &&
        translate(l.name).toLowerCase().includes(search().toLowerCase().trim()),
    ),
  );
  return (
    <>
      <div class="catalog-search">
        <input
          placeholder={t.find}
          aria-label={t.find}
          type="search"
          value={search()}
          onInput={(e) => {
            setSearch(e.currentTarget.value);
            setLimit(50);
          }}
        />
        <select
          aria-label={t.tag}
          onChange={(e) => {
            setTag(e.currentTarget.value);
            setLimit(50);
          }}
        >
          <option value="">{t.allTags}</option>
          <For each={Object.keys(tagNames)}>{(k) => <option value={k}>{tagName(k)}</option>}</For>
        </select>
      </div>
      <h4>
        {formatted(list().length)} {t.languagesUnit}
      </h4>
      <div class="catalog">
        <For each={list().slice(0, limit())} fallback={<p>{t.none}</p>}>
          {(l) => (
            <article>
              <b>{translate(l.name)}</b>
              <small>{l.tags.map(tagName).join(" ・ ")}</small>
            </article>
          )}
        </For>
      </div>
      <Show when={limit() < list().length}>
        <button class="secondary" type="button" onClick={() => setLimit((n) => n + 50)}>
          {t.seeMore}
        </button>
      </Show>
    </>
  );
}
export function Dialog(p: { book: boolean; close: () => void }) {
  let dialog: HTMLDialogElement | undefined;
  onMount(() => dialog?.showModal());
  return (
    <dialog
      class="frame"
      ref={(element) => {
        dialog = element;
      }}
      onClose={p.close}
      aria-label={p.book ? t.book : t.play}
    >
      <div class="dialog-head">
        <h2>
          <Icon name={p.book ? "book" : "help"} />
          {p.book ? t.book : t.play}
        </h2>
        <button
          type="button"
          class="plain square"
          aria-label={t.close}
          onClick={() => dialog?.close()}
        >
          <Icon name="close" />
        </button>
      </div>
      <div class="dialog-body">
        <Show when={p.book} fallback={<Guide />}>
          <Library />
        </Show>
      </div>
    </dialog>
  );
}
