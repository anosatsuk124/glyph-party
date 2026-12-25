import type { Language, Listing, Sample } from "../shared/content.ts";

import { type Alternatives, alternatives } from "./choices.ts";

interface Row extends Listing {
  from: number;
  to: number;
  source?: string;
}

// JavaScript string offsets are UTF-16 code units in both Bun and workerd.
export function pack(languages: readonly Language[]) {
  const chunks: string[] = [];
  let offset = 0;
  const rows: Row[] = languages.map(({ samples, ...meta }) => {
    const chunk = JSON.stringify(samples);
    const from = offset;
    chunks.push(chunk);
    offset += chunk.length;
    return { ...meta, from, to: offset };
  });
  return {
    manifest: JSON.stringify({ rows, hints: alternatives(languages) }),
    body: chunks.join(""),
  };
}

export function unpack(manifest: string, body: string) {
  const { rows, hints }: { rows: Row[]; hints: Alternatives } = JSON.parse(manifest);
  // Most requests need the index and just one language. Keep cold starts cheap.
  const entries: Language[] = rows.map(({ from, to, ...meta }) => {
    let cache: Sample[] | undefined;
    return {
      ...meta,
      get samples(): Sample[] {
        if (cache === undefined) {
          const parsed: Sample[] = JSON.parse(body.slice(from, to));
          cache = parsed;
        }
        return cache;
      },
    };
  });
  return { entries, hints };
}
