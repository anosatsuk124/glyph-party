import { For } from "solid-js";
import { type Mode, modes } from "../../shared/game.ts";
import { modesJa } from "./ja.ts";

const paths = {
  arrow: "M4 12h16m-7-7 7 7-7 7",
  plus: "M12 4v16M4 12h16",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2.3c-2 1.2-2 1.5-2 2.5m0 3.2v.1",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6Zm0 0v14M6 9l2 .2m8 .1 2-.3",
  dice: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2.5 4.5h.1M12 12h.1m4.4 4.5h.1m-9.1 0h.1m8.9-9h.1",
  user: "M16 7.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 20c0-8 16-8 16 0Z",
  users: "M12 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM1 20c0-8 14-8 14 0Zm15-15q6 3 0 6m1 4q5 0 5 5",
  close: "m5 5 14 14M5 19 19 5",
  back: "M20 12H4m7 7-7-7 7-7",
  copy: "M8 8h13v13H8ZM4 16H3V3h12v1",
  check: "m4 12 5 5L20 6",
  time: "M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM10 2h4m-2 8v4l3 2m3-9 2-2",
  menu: "M4 5h16M4 12h16M4 19h16",
  play: "M6 3 20 12 6 21Z",
  star: "M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",
  minus: "M4 12h16",
  crown: "m2 6 5 5 5-8 5 8 5-5-3 12H5Zm4 15h12",
  link: "M8 10 5 13a4 4 0 1 0 6 6l3-3m2-2 3-3a4 4 0 1 0-6-6l-3 3m-2 8 8-8",
  bolt: "m14 2-11 12h8l-1 8 11-13h-8z",
  ticket: "M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4ZM15 6v2m0 3v2m0 3v1",
  chevron: "m6 9 6 6 6-6",
  shuffle: "M3 7h3c5 0 6 10 11 10h4m-3-3 3 3-3 3M3 17h3c2 0 3-2 4-3m4-5q1-2 4-2h3m-3 3 3-3-3-3",
  trophy: "M6 4h12v4c0 11-12 11-12 0zM6 6H2q0 7 6 7m10-7h4q0 7-6 7m-4 3v4m-4 1h8",
  home: "M2 11 12 3l10 8M5 10v11h14V10m-9 10v-6h4v6",
  sound: "M11 5 6 9H2v6h4l5 4V5Zm4.5 3.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13",
  mute: "M11 5 6 9H2v6h4l5 4V5Zm11 4-6 6m0-6 6 6",
};
export function Icon(p: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      width={p.size ?? 21}
      height={p.size ?? 21}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.35"
      stroke-linejoin="round"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <path d={paths[p.name]} />
    </svg>
  );
}
const pictures = {
  memory: () => (
    <g>
      <rect x="7" y="9" width="27" height="36" rx="5" fill="#fff" transform="rotate(-14 21 27)" />
      <g transform="rotate(11 34 28)">
        <rect x="20" y="10" width="27" height="36" rx="5" fill="#ff857e" />
        <path d="M33 37c-4-3-12-10-7-14q4-4 7 1 4-5 8-1c5 5-4 12-8 14Z" fill="#fff3e3" />
      </g>
    </g>
  ),
  identify: () => (
    <g>
      <path d="M5 10h37v25H22l-10 8v-8H5Z" fill="#fff" />
      <circle cx="32" cy="29" r="13" fill="#79defd" />
      <path d="m41 39 8 8" stroke-width="7" />
      <path d="m41 39 8 8" stroke="#fff" stroke-width="3" />
      <path d="M28 25q2-7 7-3t-2 7q-1 1-1 2m0 4v.2" />
    </g>
  ),
  interpret: () => (
    <g>
      <path d="M4 10h33v23H17L9 40v-7H4Z" fill="#fff" />
      <path d="M11 26l6-12 5 12m-9-4h7" />
      <path d="M23 21h27v21h-6v6l-9-6H23Z" fill="#65e2ba" />
      <path d="M30 28h13m-6-3v3m3 0q-1 6-9 10m2-8q2 6 9 8" />
    </g>
  ),
  mix: () => (
    <g transform="rotate(-9 28 28)">
      <path d="M19 6h16v5l-2 2v7l13 20a5 5 0 0 1-4 7H12a5 5 0 0 1-4-7l13-20v-7l-2-2Z" fill="#fff" />
      <path d="M16 29q6-4 12 0t11 0l7 11q2 6-4 7H12q-6-1-4-7Z" fill="#bf98ff" />
      <circle cx="22" cy="37" r="3" fill="#fff" />
      <circle cx="32" cy="40" r="1.4" />
      <path d="M43 11v8m-4-4h8M8 20v6m-3-3h6" />
    </g>
  ),
  random: () => (
    <g transform="rotate(16 26 27)">
      <rect x="8" y="8" width="38" height="38" rx="8" fill="#ffcf42" />
      <rect x="8" y="6" width="36" height="35" rx="8" fill="#fff8db" />
      <path d="M19 19c1-10 18-7 13 1-2 3-6 3-6 7m0 6v.2" stroke-width="4.5" />
      <path d="M47 1v8m-4-4h8" />
    </g>
  ),
};
export function Modes(p: { mode: Mode; onChange: (m: Mode) => void; disabled?: boolean }) {
  return (
    <div class="modes">
      <For each={modes}>
        {(m) => (
          <button
            type="button"
            data-mode={m}
            class="mode"
            aria-pressed={p.mode === m}
            disabled={p.disabled}
            onClick={() => p.onChange(m)}
          >
            <svg
              viewBox="0 0 54 54"
              fill="none"
              stroke="currentColor"
              stroke-width="2.7"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              {pictures[m]()}
            </svg>
            <span>
              <b>{modesJa[m].title}</b>
              <small>{modesJa[m].brief}</small>
            </span>
            <span class="chosen" aria-hidden="true">
              <Icon name="check" size={13} />
            </span>
          </button>
        )}
      </For>
    </div>
  );
}
