import { CEFR_SONGS } from "@/data/cefr-songs";
import { fetchLyricsSample } from "@/lib/lrclib";
import type { Level } from "@/types";

const A1_WORDS = new Set(
  `
the be to of and a in that have i it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us yes no baby yeah oh la na love you i me my we our
hello hi thank please sorry yes no stop start play run walk sit stand eat drink sleep wake home school friend family boy girl man woman child mother father
happy sad big small hot cold good bad nice new old first last next today tomorrow yesterday always never sometimes
`.match(/[a-z]+/g) ?? [],
);

const A2_WORDS = new Set(
  `
because really never always together forever heart world life night light dream feel feeling fall falling leave leaving stay change changed remember forget
beautiful wonderful somebody nobody everyone everything nothing somebody anybody
should could would might need try trying tried wait waiting call calling hold holding
dance dancing song music radio party summer winter rain sun moon star stars
`.match(/[a-z]+/g) ?? [],
);

const COMPLEX_RE =
  /\b(although|however|whether|whom|whose|despite|whereas|ought|whereby|furthermore|consequently|albeit)\b/i;

const TITLE_A1_RE = /\b(nursery|lullaby|kids?|children|phonics|abc|beginner|twinkle|jingle bells)\b/i;
const TITLE_C1_RE = /\b(rap god|bohemian|shakespeare|symphony)\b/i;

function norm(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const KNOWN = CEFR_SONGS.map(([title, artist, level]) => ({
  title: norm(title),
  artist: norm(artist),
  level,
}));

export function lookupKnownLevel(title: string, artist: string): Level | null {
  const t = norm(title);
  const a = norm(artist);
  if (!t) return null;

  for (const row of KNOWN) {
    const titleHit =
      t === row.title ||
      (row.title.length >= 10 && t.includes(row.title));
    if (!titleHit) continue;
    const artistHit = !a || a.includes(row.artist) || row.artist.includes(a);
    if (artistHit) return row.level;
    if (t === row.title && row.title.split(" ").length >= 3) return row.level;
  }
  return null;
}

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z']+/g) ?? []).map((w) => w.replace(/'/g, ""));
}

export function scoreLyricsLevel(text: string): Level {
  const words = tokenize(text).filter((w) => w.length > 1);
  const unique = [...new Set(words)];
  if (unique.length < 12) return "B1";

  const rare = unique.filter((w) => w.length >= 8 && !A1_WORDS.has(w) && !A2_WORDS.has(w));
  const rarePct = rare.length / unique.length;
  const a1pct = unique.filter((w) => A1_WORDS.has(w)).length / unique.length;
  const avgLen = unique.reduce((sum, w) => sum + w.length, 0) / unique.length;
  const complex = COMPLEX_RE.test(text);

  if (complex || rarePct >= 0.22) return "C1";
  if (rarePct >= 0.14) return "B2";
  if (a1pct >= 0.55 && avgLen <= 4.5 && rarePct < 0.06) return "A1";
  if (a1pct >= 0.4 && avgLen <= 5 && rarePct < 0.1) return "A2";
  return "B1";
}

export function classifyLevel(title: string, artist: string, lyricsSample: string | null): Level {
  const known = lookupKnownLevel(title, artist);
  if (known) return known;
  const titled = heuristicFromTitle(title, artist);
  if (titled) return titled;
  if (lyricsSample) return scoreLyricsLevel(lyricsSample);
  return "B1";
}

function heuristicFromTitle(title: string, artist: string): Level | null {
  const blob = `${title} ${artist}`;
  if (TITLE_A1_RE.test(blob)) return "A1";
  if (TITLE_C1_RE.test(blob)) return "C1";
  return null;
}

export async function estimateLevel(title: string, artist: string, signal?: AbortSignal): Promise<Level> {
  const known = lookupKnownLevel(title, artist);
  if (known) return known;
  const titled = heuristicFromTitle(title, artist);
  if (titled) return titled;
  const sample = await fetchLyricsSample(title, artist, signal);
  return classifyLevel(title, artist, sample);
}

export function emptyLevelCounts(): Record<Level, number> {
  return { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0 };
}

export function countByLevel<T extends { level: Level }>(items: T[]): Record<Level, number> {
  const counts = emptyLevelCounts();
  for (const item of items) {
    counts[item.level] += 1;
  }
  return counts;
}
