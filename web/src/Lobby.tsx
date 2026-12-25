import { createMemo, createSignal, For, Show } from "solid-js";
import { translate } from "../../shared/content.ts";
import {
  caps,
  durations,
  filtered,
  paces,
  poolSize,
  required,
  type Settings,
  type Snapshot,
  tagNames,
} from "../../shared/game.ts";
import { catalog, counts, formatted, tagName } from "./catalog.ts";
import { Icon, Modes } from "./Icons.tsx";
import { modesJa, pacesJa, t } from "./ja.ts";
import type { RoomSession } from "./session.ts";
import { play } from "./sound.ts";

interface Dial {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  update: (v: number) => void;
  disabled: boolean;
}
function Stepper(p: Dial) {
  return (
    <div class="dial">
      <span>{p.label}</span>
      <div>
        <button
          type="button"
          disabled={p.disabled || p.value <= p.min}
          aria-label={`${p.label} −`}
          onClick={() => p.update(p.value - 1)}
        >
          <Icon name="minus" size={16} />
        </button>
        <b>
          {p.value}
          {p.unit}
        </b>
        <button
          type="button"
          disabled={p.disabled || p.value >= p.max}
          aria-label={`${p.label} ＋`}
          onClick={() => p.update(p.value + 1)}
        >
          <Icon name="plus" size={16} />
        </button>
      </div>
    </div>
  );
}
export interface Scene {
  room: RoomSession;
  state: Snapshot;
}
type Change = (patch: Partial<Settings>) => void;
function Tags(p: { s: Settings; edit: Change; locked: boolean }) {
  const [more, setMore] = createSignal(false);
  const keys = Object.keys(tagNames);
  function toggle(k: string) {
    const tags = p.s.tags.includes(k) ? p.s.tags.filter((v) => v !== k) : [...p.s.tags, k];
    p.edit({ tags });
  }
  return (
    <section class="tags">
      <div class="line-head">
        <h3>
          {t.tag}
          <small>{t.tagsHint}</small>
        </h3>
        <Show when={p.s.tags.length > 0}>
          <button
            class="link-btn"
            type="button"
            disabled={p.locked}
            onClick={() => p.edit({ tags: [] })}
          >
            {t.clear}
          </button>
        </Show>
      </div>
      <div class="options">
        <For each={keys.filter((k, i) => more() || i < 15 || p.s.tags.includes(k))}>
          {(k) => (
            <button
              type="button"
              aria-pressed={p.s.tags.includes(k)}
              disabled={p.locked}
              onClick={() => toggle(k)}
            >
              {tagName(k)} <small>{counts.get(k)}</small>
            </button>
          )}
        </For>
      </div>
      <div class="tag-footer">
        <button
          class="link-btn"
          type="button"
          aria-expanded={more()}
          onClick={() => setMore(!more())}
        >
          {more() ? t.less : t.more}
          <Icon name="chevron" size={17} />
        </button>
        <Show when={p.s.tags.length > 1}>
          <div class="switches">
            <For each={[false, true]}>
              {(v) => (
                <button
                  type="button"
                  aria-pressed={p.s.intersect === v}
                  disabled={p.locked}
                  onClick={() => p.edit({ intersect: v })}
                >
                  {v ? t.allTag : t.anyTag}
                </button>
              )}
            </For>
          </div>
        </Show>
      </div>
    </section>
  );
}
function Numbers(p: { s: Settings; edit: Change; locked: boolean }) {
  const multi = () => p.s.mode === "mix" || p.s.mode === "random";
  return (
    <div class="settings">
      <Show when={p.s.mode !== "memory"}>
        <section>
          <h3>{t.timing}</h3>
          <div class="options">
            <For each={paces.filter((v) => multi() || v !== "alternate")}>
              {(v) => (
                <button
                  type="button"
                  disabled={p.locked}
                  aria-pressed={p.s.pace === v}
                  onClick={() => p.edit({ pace: v })}
                >
                  {pacesJa[v]}
                </button>
              )}
            </For>
          </div>
          <p class="sub">
            {p.s.pace === "buzz" ? t.fast : p.s.pace === "alternate" ? t.alt : t.together}
          </p>
        </section>
      </Show>
      <section>
        <h3>{t.turnLimit}</h3>
        <div class="options">
          <For each={durations}>
            {(v) => (
              <button
                type="button"
                disabled={p.locked}
                aria-pressed={p.s.seconds === v}
                onClick={() => p.edit({ seconds: v })}
              >
                {v}
                {t.sec}
              </button>
            )}
          </For>
        </div>
      </section>
      <div class="dials">
        <Show when={p.s.mode !== "memory"}>
          <Stepper
            label={t.choices}
            value={p.s.choices}
            min={2}
            max={10}
            update={(n) => p.edit({ choices: n })}
            unit={t.choice}
            disabled={p.locked}
          />
          <Stepper
            label={t.questions}
            value={p.s.questions}
            min={1}
            max={30}
            update={(n) => p.edit({ questions: n })}
            unit={t.question}
            disabled={p.locked}
          />
        </Show>
        <Show when={multi() || p.s.mode === "memory"}>
          <Stepper
            label={t.pairs}
            value={p.s.pairs}
            min={2}
            max={12}
            update={(n) => p.edit({ pairs: n })}
            unit={t.pair}
            disabled={p.locked}
          />
        </Show>
        <Show when={multi()}>
          <Stepper
            label={t.sets}
            value={p.s.sets}
            min={p.s.mode === "mix" ? 2 : 1}
            max={12}
            update={(n) => p.edit({ sets: n })}
            unit={t.set}
            disabled={p.locked}
          />
        </Show>
      </div>
    </div>
  );
}
export function Lobby(p: Scene) {
  const s = () => p.state.settings;
  const selected = createMemo(() => filtered(catalog, s()));
  const unranked = createMemo(
    () => selected().length > 0 && selected().every((l) => l.rank === undefined),
  );
  const size = () => poolSize(selected().length, s());
  const need = () => required(s());
  const locked = () => !p.room.owner();
  const allowed = () => size() >= need();
  function change(patch: Partial<Settings>) {
    play("tap");
    const next = { ...s(), ...patch };
    if (patch.mode !== undefined) {
      if (patch.mode === "mix" || patch.mode === "random") {
        next.sets = Math.max(2, next.sets);
        next.pace = "alternate";
      } else if (next.pace === "alternate") {
        next.pace = "all";
      }
      if (patch.mode === "random") {
        next.shuffle = true;
      }
    }
    if (patch.tags || patch.intersect !== undefined || patch.cap !== undefined) {
      const nextList = filtered(catalog, next);
      if (
        patch.tags &&
        patch.shuffle === undefined &&
        nextList.length > 0 &&
        nextList.every((l) => l.rank === undefined)
      ) {
        next.shuffle = true;
      }
      const max = Math.max(2, poolSize(nextList.length, next));
      next.pairs = Math.min(max, next.pairs);
      if (next.mode !== "interpret") {
        next.choices = Math.min(max, next.choices);
      }
    }
    p.room.send({ type: "settings", settings: next });
  }
  return (
    <div class="lobby">
      <section class="panel">
        <h2>
          <span class="mark" />
          {t.lobby}
        </h2>
        <Modes mode={s().mode} onChange={(mode) => change({ mode })} disabled={locked()} />
        <p class="sub">{modesJa[s().mode].help}</p>
        <Numbers s={s()} edit={change} locked={locked()} />
      </section>
      <section class="panel pool">
        <div class="line-head">
          <h2>
            <span class="mark" />
            {t.deck}
          </h2>
          <span class="pill">
            {formatted(size())} {t.languages}
          </span>
        </div>
        <div class="line-head">
          <h3>
            {t.preset}
            <small>{t.limit}</small>
          </h3>
          <div class="switches">
            <For each={[false, true]}>
              {(v) => (
                <button
                  type="button"
                  aria-pressed={s().shuffle === v}
                  disabled={locked()}
                  onClick={() => change({ shuffle: v })}
                >
                  {v ? t.shuffle : t.sort}
                </button>
              )}
            </For>
          </div>
        </div>
        <div class="options caps">
          <For each={caps}>
            {(n) => (
              <button
                type="button"
                aria-pressed={s().cap === n}
                disabled={locked()}
                onClick={() => change({ cap: n })}
              >
                {n || "ALL"}
              </button>
            )}
          </For>
        </div>
        <Tags s={s()} edit={change} locked={locked()} />
        <details>
          <summary>
            {t.list}（{formatted(selected().length)} {t.languages}）
          </summary>
          <p class="preview">
            {selected()
              .slice(0, s().shuffle || unranked() ? undefined : size())
              .map((l) => translate(l.name))
              .join("　／　")}
          </p>
        </details>
      </section>
      <div class="start-bar frame">
        <div>
          <b>
            {modesJa[s().mode].title} ・ {size()} {t.languages}
          </b>
          <small>{allowed() ? t.soloJoin : need() + t.need}</small>
        </div>
        <button
          class="primary"
          type="button"
          disabled={locked() || !allowed()}
          onClick={() => p.room.send({ type: "start", step: p.state.step })}
        >
          <Icon name="play" />
          {locked() ? t.waiting : t.start}
        </button>
      </div>
    </div>
  );
}
