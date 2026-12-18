export const LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export type Level = (typeof LEVELS)[number];

export const SONG_LANGUAGE_IDS = ["en", "tr", "es", "fr", "de", "it", "ko", "ja", "fa"] as const;
export type SongLanguage = (typeof SONG_LANGUAGE_IDS)[number];
export type LanguageFilter = SongLanguage | "all";

export type SongSource = "catalog" | "youtube";

export type Song = {
  id: string;
  title: string;
  artist: string;
  level: Level;
  file: string;
  duration: number;
  youtubeId?: string;
  source?: SongSource;
  thumbnail?: string;
  language?: SongLanguage;
};

export type LyricLine = {
  time: number;
  text: string;
};

export type SessionStatus = "idle" | "running" | "finished";
export type Gate = "idle" | "intro" | "typing" | "waiting-music" | "waiting-typer" | "finished";

export interface KeystrokeEvent {
  index: number;
  expected: string;
  typed: string;
  correct: boolean;
  t: number;
  latency: number;
}

export interface SessionMetrics {
  wpm: number;
  grossWpm: number;
  cpm: number;
  accuracy: number;
  errors: number;
  durationMs: number;
  consistency: number | null;
}

export interface KeyStat {
  attempts: number;
  errors: number;
  totalLatency: number;
  latencyCount: number;
}
export type KeyStatsMap = Record<string, KeyStat>;
