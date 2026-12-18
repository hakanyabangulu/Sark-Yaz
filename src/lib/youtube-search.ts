import { filterMeta, type LanguageFilter } from "@/lib/language";

export class YoutubeSearchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "YoutubeSearchError";
  }
}

export type YoutubeMusicHit = {
  youtubeId: string;
  title: string;
  artist: string;
  duration: number;
  thumbnail?: string;
};

const SEARCH_URL = "https://music.youtube.com/youtubei/v1/search?prettyPrint=false";
const SONGS_FILTER = "EgWKAQIIAWoMEA4QChADEAQQCRAF";
const CLIENT_VERSION = "1.20251015.01.00";
const MIN_DURATION = 60;
const MAX_DURATION = 8 * 60;
const SKIP_RE =
  /\b(karaoke|instrumental|tribute|nightcore|slowed|reverb|8d audio|1 hour|10 hours|piano cover)\b/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collectRenderers(node: unknown, acc: Record<string, unknown>[]): void {
  if (Array.isArray(node)) {
    for (const item of node) collectRenderers(item, acc);
    return;
  }
  if (!isRecord(node)) return;
  const renderer = node.musicResponsiveListItemRenderer;
  if (isRecord(renderer)) acc.push(renderer);
  for (const value of Object.values(node)) collectRenderers(value, acc);
}

function readRuns(node: unknown): Array<{ text: string; pageType?: string; videoId?: string }> {
  if (!isRecord(node) || !Array.isArray(node.runs)) return [];
  const runs: Array<{ text: string; pageType?: string; videoId?: string }> = [];
  for (const run of node.runs) {
    if (!isRecord(run) || typeof run.text !== "string") continue;
    let pageType: string | undefined;
    let videoId: string | undefined;
    const nav = run.navigationEndpoint;
    if (isRecord(nav)) {
      const watch = nav.watchEndpoint;
      if (isRecord(watch) && typeof watch.videoId === "string") {
        videoId = watch.videoId;
      }
      const browse = nav.browseEndpoint;
      if (isRecord(browse)) {
        const ctx = browse.browseEndpointContextSupportedConfigs;
        if (isRecord(ctx)) {
          const music = ctx.browseEndpointContextMusicConfig;
          if (isRecord(music) && typeof music.pageType === "string") {
            pageType = music.pageType;
          }
        }
      }
    }
    runs.push({ text: run.text, pageType, videoId });
  }
  return runs;
}

function parseDuration(text: string): number | null {
  const parts = text.trim().split(":").map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 2 && parts[0] !== undefined && parts[1] !== undefined) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3 && parts[0] !== undefined && parts[1] !== undefined && parts[2] !== undefined) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return null;
}

function pickThumbnail(renderer: Record<string, unknown>): string | undefined {
  const thumb = renderer.thumbnail;
  if (!isRecord(thumb)) return undefined;
  const music = thumb.musicThumbnailRenderer;
  if (!isRecord(music) || !isRecord(music.thumbnail) || !Array.isArray(music.thumbnail.thumbnails)) {
    return undefined;
  }
  const urls = music.thumbnail.thumbnails
    .map((item) => (isRecord(item) && typeof item.url === "string" ? item.url : null))
    .filter((url): url is string => Boolean(url));
  return urls[urls.length - 1] ?? urls[0];
}

function pickVideoId(renderer: Record<string, unknown>): string | undefined {
  const data = renderer.playlistItemData;
  if (isRecord(data) && typeof data.videoId === "string") return data.videoId;
  const nav = renderer.navigationEndpoint;
  if (isRecord(nav) && isRecord(nav.watchEndpoint) && typeof nav.watchEndpoint.videoId === "string") {
    return nav.watchEndpoint.videoId;
  }
  return undefined;
}

function parseHit(renderer: Record<string, unknown>): YoutubeMusicHit | null {
  const columns = Array.isArray(renderer.flexColumns) ? renderer.flexColumns : [];
  const titleCol = isRecord(columns[0]) ? columns[0].musicResponsiveListItemFlexColumnRenderer : undefined;
  const subCol = isRecord(columns[1]) ? columns[1].musicResponsiveListItemFlexColumnRenderer : undefined;
  const titleRuns = readRuns(isRecord(titleCol) ? titleCol.text : undefined);
  const subRuns = readRuns(isRecord(subCol) ? subCol.text : undefined);
  const title = titleRuns.map((r) => r.text).join("").trim();
  if (!title) return null;

  const youtubeId = pickVideoId(renderer) ?? titleRuns.find((r) => r.videoId)?.videoId;
  if (!youtubeId) return null;

  const artistRun = subRuns.find((r) => r.pageType === "MUSIC_PAGE_TYPE_ARTIST");
  const parts = subRuns
    .map((r) => r.text)
    .join("")
    .split(/\s*•\s*/u)
    .map((p) => p.trim())
    .filter(Boolean);
  const durationText = parts[parts.length - 1] ?? "";
  const duration = parseDuration(durationText);
  if (duration === null || duration < MIN_DURATION || duration > MAX_DURATION) return null;

  const artist = (artistRun?.text ?? parts[0] ?? "Unknown").trim();
  if (SKIP_RE.test(`${title} ${artist} ${parts.join(" ")}`)) return null;

  return {
    youtubeId,
    title,
    artist,
    duration,
    thumbnail: pickThumbnail(renderer),
  };
}

export async function searchYouTubeMusic(
  query: string,
  signal?: AbortSignal,
  language: LanguageFilter = "all",
): Promise<YoutubeMusicHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const meta = filterMeta(language);

  async function postSearch(hl: string, gl: string): Promise<Response> {
    return fetch(SEARCH_URL, {
      method: "POST",
      cache: "no-store",
      signal,
      headers: {
        "Content-Type": "application/json",
        Origin: "https://music.youtube.com",
        Referer: "https://music.youtube.com/",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: "WEB_REMIX",
            clientVersion: CLIENT_VERSION,
            hl,
            gl,
          },
        },
        query: q,
        params: SONGS_FILTER,
      }),
    });
  }

  let res: Response;
  try {
    res = await postSearch(meta.hl, meta.gl);
    if (!res.ok && meta.gl !== "US") {
      res = await postSearch(meta.hl, "US");
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err;
    throw new YoutubeSearchError("YouTube Music araması başarısız. İnternet bağlantınızı kontrol edin.");
  }

  if (!res.ok) {
    throw new YoutubeSearchError("YouTube Music yanıt vermedi. Biraz sonra tekrar deneyin.");
  }

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new YoutubeSearchError("YouTube Music yanıtı okunamadı.");
  }

  const renderers: Record<string, unknown>[] = [];
  collectRenderers(data, renderers);

  const seen = new Set<string>();
  const hits: YoutubeMusicHit[] = [];
  for (const renderer of renderers) {
    const hit = parseHit(renderer);
    if (!hit || seen.has(hit.youtubeId)) continue;
    seen.add(hit.youtubeId);
    hits.push(hit);
    if (hits.length >= 40) break;
  }

  return hits;
}
