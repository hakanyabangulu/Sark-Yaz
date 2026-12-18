import { z } from "zod";
import type { LyricLine } from "@/types";

const LRCLIB_BASE = "https://lrclib.net";
const USER_AGENT = "SarkiYaz/1.0 (local educational app)";

const trackSchema = z.object({
  syncedLyrics: z.string().nullable().optional(),
  plainLyrics: z.string().nullable().optional(),
  duration: z.number().optional(),
  trackName: z.string().optional(),
  artistName: z.string().optional(),
});

export class LyricsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LyricsError";
  }
}

const TIME_RE = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/g;

export function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];

  for (const raw of lrc.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    TIME_RE.lastIndex = 0;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = TIME_RE.exec(line)) !== null) {
      const mm = Number(match[1]);
      const ss = Number(match[2]);
      const frac = match[3] ?? "00";
      const fraction = frac.length === 3 ? Number(frac) / 1000 : Number(frac) / 100;
      timestamps.push(mm * 60 + ss + fraction);
    }

    if (timestamps.length === 0) continue;

    const text = line.replace(/\[\d{2}:\d{2}\.\d{2,3}\]/g, "").trim();
    if (!text) continue;

    for (const time of timestamps) {
      lines.push({ time, text });
    }
  }

  lines.sort((a, b) => a.time - b.time);
  return lines;
}

export function linesFromPlain(text: string, duration?: number): LyricLine[] {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (rows.length === 0) return [];
  const span = duration && duration > 0 ? duration : Math.max(rows.length * 2.5, 30);
  const step = span / rows.length;
  return rows.map((line, i) => ({ time: Math.round(i * step * 100) / 100, text: line }));
}

function linesFromTrack(data: unknown): LyricLine[] | null {
  const parsed = trackSchema.safeParse(data);
  if (!parsed.success) return null;
  const synced = parsed.data.syncedLyrics;
  if (!synced || !synced.trim()) return null;
  const lines = parseLrc(synced);
  return lines.length > 0 ? lines : null;
}

function plainFromTrack(data: unknown, duration?: number): LyricLine[] | null {
  const parsed = trackSchema.safeParse(data);
  if (!parsed.success) return null;
  const plain = parsed.data.plainLyrics?.trim();
  if (!plain) return null;
  const lines = linesFromPlain(plain, duration ?? parsed.data.duration);
  return lines.length > 0 ? lines : null;
}

function pickClosest<T extends { duration?: number }>(tracks: T[], duration?: number): T | undefined {
  if (tracks.length === 0) return undefined;
  if (duration === undefined) return tracks[0];
  return [...tracks].sort((a, b) => {
    const da = Math.abs((a.duration ?? duration) - duration);
    const db = Math.abs((b.duration ?? duration) - duration);
    return da - db;
  })[0];
}

function pickSearchResult(results: unknown, duration?: number): LyricLine[] | null {
  if (!Array.isArray(results)) return null;

  const tracks = results
    .map((item) => trackSchema.safeParse(item))
    .filter((r) => r.success)
    .map((r) => r.data)
    .filter((t) => Boolean(t.syncedLyrics && t.syncedLyrics.trim()));

  const chosen = pickClosest(tracks, duration);
  if (!chosen) return null;
  return linesFromTrack(chosen);
}

function pickPlainSearchResult(results: unknown, duration?: number): LyricLine[] | null {
  if (!Array.isArray(results)) return null;
  const tracks = results
    .map((item) => trackSchema.safeParse(item))
    .filter((r) => r.success)
    .map((r) => r.data)
    .filter((t) => Boolean(t.plainLyrics && t.plainLyrics.trim()));
  const chosen = pickClosest(tracks, duration);
  if (!chosen) return null;
  return plainFromTrack(chosen, duration);
}

async function fetchJson(url: string): Promise<{ ok: boolean; status: number; data: unknown }> {
  let lastAbort = false;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT },
        signal: controller.signal,
      });
      let data: unknown = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      const busy =
        res.status === 503 ||
        (isRecord(data) && (data.name === "ServerOverloaded" || data.statusCode === 503));
      if (busy && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
        continue;
      }
      return { ok: res.ok && !busy, status: res.status, data };
    } catch (err) {
      lastAbort = err instanceof Error && err.name === "AbortError";
      if (lastAbort && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
        continue;
      }
      if (lastAbort) {
        throw new LyricsError("LRCLIB zaman aşımına uğradı. İnternet bağlantınızı kontrol edin.");
      }
      throw new LyricsError("Sözler alınamadı. Ağ hatası veya LRCLIB erişilemiyor.");
    } finally {
      clearTimeout(timer);
    }
  }
  throw new LyricsError("Sözler alınamadı. Ağ hatası veya LRCLIB erişilemiyor.");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function fetchLyricsSample(
  title: string,
  artist: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const params = new URLSearchParams({
    track_name: title,
    artist_name: artist,
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(`${LRCLIB_BASE}/api/search?${params.toString()}`, {
      headers: { "User-Agent": USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    if (!Array.isArray(data)) return null;
    for (const item of data) {
      const parsed = trackSchema.safeParse(item);
      if (!parsed.success) continue;
      const plain = parsed.data.plainLyrics?.trim();
      if (plain) return plain;
      const synced = parsed.data.syncedLyrics?.trim();
      if (synced) {
        return synced
          .split(/\r?\n/)
          .map((line) => line.replace(/\[\d{2}:\d{2}\.\d{2,3}\]/g, "").trim())
          .filter(Boolean)
          .join("\n");
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export async function fetchSyncedLyrics(
  title: string,
  artist: string,
  duration?: number,
): Promise<LyricLine[] | null> {
  const getParams = new URLSearchParams({
    track_name: title,
    artist_name: artist,
  });
  if (duration !== undefined && Number.isFinite(duration)) {
    getParams.set("duration", String(Math.round(duration)));
  }

  try {
    const getResult = await fetchJson(`${LRCLIB_BASE}/api/get?${getParams.toString()}`);
    if (getResult.ok) {
      const fromGet = linesFromTrack(getResult.data);
      if (fromGet) return fromGet;
    }

    const searchParams = new URLSearchParams({
      track_name: title,
      artist_name: artist,
    });
    const searchResult = await fetchJson(`${LRCLIB_BASE}/api/search?${searchParams.toString()}`);
    if (!searchResult.ok) {
      throw new LyricsError("LRCLIB yanıt vermedi. İnternet bağlantınızı kontrol edin.");
    }

    const synced = pickSearchResult(searchResult.data, duration);
    if (synced) return synced;
    return pickPlainSearchResult(searchResult.data, duration);
  } catch (err) {
    if (err instanceof LyricsError) throw err;
    throw new LyricsError("Sözler alınamadı. Ağ hatası veya LRCLIB erişilemiyor.");
  }
}

export type LyricsFetch = {
  lyrics: LyricLine[];
  synced: boolean;
};

export async function fetchLrclibLyrics(
  title: string,
  artist: string,
  duration?: number,
): Promise<LyricsFetch | null> {
  const getParams = new URLSearchParams({
    track_name: title,
    artist_name: artist,
  });
  if (duration !== undefined && Number.isFinite(duration)) {
    getParams.set("duration", String(Math.round(duration)));
  }

  try {
    const getResult = await fetchJson(`${LRCLIB_BASE}/api/get?${getParams.toString()}`);
    if (getResult.ok) {
      const synced = linesFromTrack(getResult.data);
      if (synced) return { lyrics: synced, synced: true };
      const plain = plainFromTrack(getResult.data, duration);
      if (plain) return { lyrics: plain, synced: false };
    }

    const searchParams = new URLSearchParams({
      track_name: title,
      artist_name: artist,
    });
    const searchResult = await fetchJson(`${LRCLIB_BASE}/api/search?${searchParams.toString()}`);
    if (!searchResult.ok) {
      throw new LyricsError("LRCLIB yanıt vermedi. İnternet bağlantınızı kontrol edin.");
    }

    const synced = pickSearchResult(searchResult.data, duration);
    if (synced) return { lyrics: synced, synced: true };
    const plain = pickPlainSearchResult(searchResult.data, duration);
    if (plain) return { lyrics: plain, synced: false };
    return null;
  } catch (err) {
    if (err instanceof LyricsError) throw err;
    throw new LyricsError("Sözler alınamadı. Ağ hatası veya LRCLIB erişilemiyor.");
  }
}
