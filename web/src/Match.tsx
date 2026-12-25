import { createEffect, createSignal, For, Index, Match, onCleanup, Show, Switch } from "solid-js";
import type { Kind } from "../../shared/content.ts";
import type { Face, Key, PublicQuiz, Snapshot } from "../../shared/game.ts";
import { Icon } from "./Icons.tsx";
import { kindsJa, modesJa, pacesJa, t } from "./ja.ts";
import type { Scene } from "./Lobby.tsx";
import { play } from "./sound.ts";

function isProse(kind: Kind) {
  return kind === "word" || kind === "phrase";
}
export function Players(p: Scene) {
  const sorted = () => [...p.state.players].sort((a, b) => b.score - a.score);
  return (
    <div class="players">
      <div class="line-head">
        <h3>
          <Icon name="users" />
          {p.state.phase === "lobby" ? t.members : t.ranking}
        </h3>
        <span class="badge">{p.state.players.filter((v) => v.online).length}</span>
      </div>
      <div class="score-row">
        <For each={sorted()}>
          {(v) => (
            <div class="person" data-self={v.id === p.room.me()} data-offline={!v.online}>
              <div class="avatar" data-n={p.state.players.findIndex((x) => x.id === v.id) % 5}>
                {Array.from(v.name)[0]}
              </div>
              <div class="person-name">
                <b>{v.name}</b>
                <small>
                  {v.id === p.state.host ? `${t.host} ` : ""}
                  {v.id === p.room.me() ? `${t.you} ` : ""}
                  {v.online
                    ? !v.playing && p.state.phase !== "lobby"
                      ? t.spectator
                      : ""
                    : t.offline}
                </small>
              </div>
              <Show when={p.state.phase !== "lobby"}>
                <span class="score">
                  {v.score}
                  <small> {t.points}</small>
                </span>
              </Show>
              <Show when={v.answered && p.state.phase === "quiz"}>
                <Icon name="check" size={17} />
              </Show>
              <Show when={v.id === p.state.turn && p.state.phase === "memory"}>
                <Icon name="play" size={16} />
              </Show>
              <Show
                when={v.score === sorted()[0]?.score && p.state.phase === "over" && v.score > 0}
              >
                <Icon name="crown" />
              </Show>
            </div>
          )}
        </For>
      </div>
    </div>
  );
}
function Timer(p: { state: Snapshot }) {
  const [remain, setRemain] = createSignal(0);
  createEffect(() => {
    const s = p.state;
    const until = performance.now() + s.deadline - s.now;
    let lastTick = 6;
    const update = () => {
      const left = Math.max(0, until - performance.now());
      setRemain(left);
      const sec = Math.ceil(left / 1000);
      if ((s.phase === "quiz" || s.phase === "memory") && sec > 0 && sec <= 5 && sec < lastTick) {
        lastTick = sec;
        play("tick");
      }
    };
    update();
    const handle = globalThis.setInterval(update, 100);
    onCleanup(() => globalThis.clearInterval(handle));
  });
  return (
    <span class="timer" data-urgent={remain() <= 5000}>
      <Icon name="time" size={19} />
      {Math.ceil(remain() / 1000)}
      {t.sec}
    </span>
  );
}
function Solution(p: { answer: Key }) {
  return (
    <div class="solution">
      <b>{p.answer.name}</b>
      <p>{p.answer.meaning.split(" ／ ").join("　/　")}</p>
      <Show when={p.answer.note}>
        <details>
          <summary>{t.original}</summary>
          <small>{t.originalHint}</small>
          <pre>{p.answer.note}</pre>
        </details>
      </Show>
      <Show when={p.answer.source}>
        <a target="_blank" href={p.answer.source} rel="noreferrer">
          {t.source} ↗
        </a>
      </Show>
    </div>
  );
}
function Prompt(p: { front: Face; language: string | null }) {
  return (
    <div class="prompt">
      <div>
        <i />
        <i />
        <i />
        <strong>
          {p.language ? p.language + " ・ " : ""}
          {kindsJa[p.front.kind]}
        </strong>
      </div>
      <pre dir="auto" classList={{ long: p.front.text.length > 90, prose: isProse(p.front.kind) }}>
        {p.front.text}
      </pre>
    </div>
  );
}
function nextLabel(s: Snapshot) {
  if (s.phase === "over") {
    return t.again;
  }
  if (s.phase === "between") {
    return t.goSet;
  }
  if (s.question === s.settings.questions) {
    return s.set === s.total ? t.result : t.nextSteps;
  }
  return t.next;
}
function Next(p: Scene) {
  return (
    <button
      class="primary next"
      type="button"
      disabled={!p.room.owner()}
      onClick={() =>
        p.room.send({ type: p.state.phase === "over" ? "reset" : "next", step: p.state.step })
      }
    >
      {p.room.owner() ? nextLabel(p.state) : t.waiting}
      <Icon name="arrow" />
    </button>
  );
}
function promptTitle(s: Snapshot, q: PublicQuiz) {
  if (s.round.style === "identify") {
    return t.questionName;
  }
  switch (q.front.kind) {
    case "ops":
      return t.ops;
    case "excerpt":
      return t.ex;
    case "programs":
      return t.programs;
    default:
      return t.questionMeaning;
  }
}
function Quiz(p: Scene & { quiz: PublicQuiz }) {
  const player = () => p.state.players.find((v) => v.id === p.room.me());
  const open = () => p.state.phase === "quiz" && player()?.playing && !player()?.answered;
  const answered = () => p.state.players.filter((v) => v.playing && v.answered).length;
  const correct = () => p.quiz.correct === player()?.choice;
  return (
    <section class="panel quiz">
      <div class="line-head">
        <span class="pill">{pacesJa[p.state.round.speed]}</span>
        <b>
          Q {p.state.question} / {p.state.settings.questions}
        </b>
      </div>
      <h2>{promptTitle(p.state, p.quiz)}</h2>
      <Prompt language={p.quiz.language} front={p.quiz.front} />
      <div class="answers">
        <Index each={p.quiz.options}>
          {(option, i) => (
            <button
              class="answer"
              type="button"
              disabled={!open()}
              classList={{
                yes: p.quiz.correct === i,
                no: player()?.choice === i && p.quiz.correct !== i,
              }}
              onClick={() => p.room.send({ type: "pick", step: p.state.step, index: i })}
            >
              <span>{String.fromCharCode(65 + i)}</span>
              <b>{option()}</b>
              <Show when={p.quiz.correct === i}>
                <Icon name="check" />
              </Show>
              <Show when={player()?.choice === i && p.quiz.correct !== i}>
                <Icon name="close" />
              </Show>
            </button>
          )}
        </Index>
      </div>
      <Show
        when={p.quiz.solution}
        fallback={
          <div class="quiz-foot" aria-live="polite">
            <span>{player()?.answered ? t.accepted : t.waitingAnswer}</span>
            <b>
              {answered()} /{" "}
              {p.state.players.filter((v) => v.playing && (v.online || v.answered)).length}{" "}
              {t.answers}
            </b>
          </div>
        }
      >
        {(solution) => (
          <div class="reveal" aria-live="polite">
            <div class="line-head">
              <h2>
                {player()?.playing
                  ? correct()
                    ? `${t.good} +100`
                    : player()?.answered
                      ? t.wrong
                      : t.timeout
                  : t.correct}
              </h2>
              <Next {...p} />
            </div>
            <Solution answer={solution()} />
            <div class="votes">
              <For each={p.state.players.filter((v) => v.playing)}>
                {(v) => (
                  <span data-ok={v.choice === p.quiz.correct}>
                    {v.name}　{v.choice === null ? "—" : String.fromCharCode(65 + v.choice)}
                    {v.choice === p.quiz.correct ? " ✓" : ""}
                  </span>
                )}
              </For>
            </div>
          </div>
        )}
      </Show>
    </section>
  );
}
function Board(p: Scene) {
  const mine = () => p.state.turn === p.room.me();
  const peeking = () => p.state.phase === "peek";
  const matched = () => p.state.tiles.filter((v) => v.owner).length / 2;
  const isPair = () => p.state.flips.every((i) => p.state.tiles[i]?.owner);
  const status = () => {
    if (peeking()) {
      return isPair() ? `${t.found} +100` : t.miss;
    }
    return mine()
      ? t.yourTurn
      : p.state.players.find((v) => v.id === p.state.turn)?.name + t.theirTurn;
  };
  const [review, setReview] = createSignal<number>();
  const visible = () =>
    p.state.flips.length > 0 ? p.state.flips : review() === undefined ? [] : [review() ?? 0];
  function click(i: number) {
    const tile = p.state.tiles[i];
    if (tile?.owner) {
      play("tap");
      setReview(i);
      return;
    }
    setReview(undefined);
    p.room.send({ type: "pick", step: p.state.step, index: i });
  }
  return (
    <section class="panel memory">
      <div class="line-head">
        <h2>{t.pairHint}</h2>
        <b>
          {matched()}/{p.state.settings.pairs} {t.pair} ・ {p.state.moves}
          {t.flips}
        </b>
      </div>
      <div class="turn" aria-live="polite" classList={{ yellow: mine() }}>
        {status()}
      </div>
      <div class="board" data-size={p.state.tiles.length}>
        <Index each={p.state.tiles}>
          {(tile, i) => (
            <button
              type="button"
              class="tile"
              classList={{ face: Boolean(tile().front), done: Boolean(tile().owner) }}
              aria-label={t.card + (i + 1) + (tile().front?.text ?? "")}
              disabled={
                tile().owner
                  ? p.state.flips.length > 0
                  : peeking() || !mine() || Boolean(tile().front)
              }
              onClick={() => click(i)}
            >
              <span class="number">{i + 1}</span>
              <Show
                when={tile().front}
                fallback={
                  <div class="back">
                    <span>?</span>
                  </div>
                }
              >
                {(f) => (
                  <>
                    <pre dir="auto" classList={{ prose: isProse(f().kind) }}>
                      {f().text}
                    </pre>
                    <Show when={tile().solution}>{(info) => <b>{info().name}</b>}</Show>
                  </>
                )}
              </Show>
            </button>
          )}
        </Index>
      </div>
      <div class="tray" classList={{ open: visible().length > 0 }} aria-live="polite">
        <For each={visible()} fallback={<span class="sub">{t.memoryTip}</span>}>
          {(n) => (
            <Show when={p.state.tiles[n]?.front}>
              {(face) => (
                <article>
                  <b>
                    #{n + 1}　{kindsJa[face().kind]}
                  </b>
                  <pre dir="auto" classList={{ prose: isProse(face().kind) }}>
                    {face().text}
                  </pre>
                  <Show when={p.state.tiles[n]?.solution}>{(a) => <Solution answer={a()} />}</Show>
                </article>
              )}
            </Show>
          )}
        </For>
        <Show when={review() !== undefined && p.state.flips.length === 0}>
          <button
            type="button"
            class="plain square"
            aria-label={t.close}
            onClick={() => setReview(undefined)}
          >
            <Icon name="close" />
          </button>
        </Show>
      </div>
    </section>
  );
}
function Results(p: Scene) {
  const ranked = () =>
    [...p.state.players].filter((v) => v.playing || v.score > 0).sort((a, b) => b.score - a.score);
  return (
    <section class="panel results">
      <div class="cup">
        <Icon name="trophy" size={62} />
      </div>
      <h2>{p.state.phase === "over" ? t.end : t.intermission}</h2>
      <p>{ranked().length === 1 ? t.soloRecord : t.sum}</p>
      <For each={ranked()}>
        {(v) => (
          <div class="place">
            <b>#{ranked().findIndex((x) => x.score === v.score) + 1}</b>
            <span>{v.name}</span>
            <strong>
              {v.score} {t.points}
            </strong>
          </div>
        )}
      </For>
      <div class="summary">
        <For each={p.state.history}>
          {(set, i) => (
            <div>
              <b>
                {i() + 1}. {modesJa[set.round.style].title}
              </b>
              <span>{set.points.map((v) => `${v.name} +${v.gain}`).join(" ・ ")}</span>
            </div>
          )}
        </For>
      </div>
      <Next {...p} />
      <Show when={p.state.tiles.length > 0}>
        <details class="recap">
          <summary>
            {t.review}（{p.state.moves}
            {t.flips}）
          </summary>
          <For each={p.state.tiles}>
            {(tile, i) => (
              <Show when={tile.solution}>
                {(answer) => (
                  <article>
                    <b>
                      #{i() + 1}　{kindsJa[answer().kind]}
                    </b>
                    <pre dir="auto" classList={{ prose: isProse(answer().kind) }}>
                      {answer().text}
                    </pre>
                    <Solution answer={answer()} />
                  </article>
                )}
              </Show>
            )}
          </For>
        </details>
      </Show>
    </section>
  );
}
export function MatchView(p: Scene) {
  const watching = () => !p.state.players.find((v) => v.id === p.room.me())?.playing;
  function reset() {
    // biome-ignore lint/suspicious/noAlert: Confirm the host is ending play for everyone.
    if (globalThis.confirm(t.stop)) {
      p.room.send({ type: "reset", step: p.state.step });
    }
  }
  return (
    <div class="match">
      <div class="line-head play-top">
        <b>
          {modesJa[p.state.round.style].title}　{p.state.set}/{p.state.total} {t.set}
        </b>
        <Show when={p.state.deadline > 0}>
          <Timer state={p.state} />
        </Show>
      </div>
      <Show when={watching() && p.state.phase !== "over"}>
        <p>{t.watch}</p>
      </Show>
      <Switch fallback={<Results {...p} />}>
        <Match when={p.state.phase === "memory" || p.state.phase === "peek"}>
          <Board {...p} />
        </Match>
        <Match when={(p.state.phase === "quiz" || p.state.phase === "reveal") && p.state.quiz}>
          {(q) => <Quiz {...p} quiz={q()} />}
        </Match>
      </Switch>
      <Show when={p.room.owner() && p.state.phase !== "over"}>
        <button class="link-btn return" type="button" onClick={reset}>
          <Icon name="back" size={16} />
          {t.skip}
        </button>
      </Show>
    </div>
  );
}
