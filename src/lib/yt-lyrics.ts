export class YoutubeLyricsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "YoutubeLyricsError";
  }
}

const BROWSE_URL = "https://music.youtube.com/youtubei/v1/browse?prettyPrint=false";
const NEXT_URL = "https://music.youtube.com/youtubei/v1/next?prettyPrint=false";
const CLIENT = {
  clientName: "WEB_REMIX",
  clientVersion: "1.20251015.01.00",
  hl: "en",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(node: unknown): string {
  if (typeof node === "string") return node;
  if (!isRecord(node)) return "";
  if (typeof node.simpleText === "string") return node.simpleText;
  if (!Array.isArray(node.runs)) return "";
  return node.runs
    .map((run) => (isRecord(run) && typeof run.text === "string" ? run.text : ""))
    .join("");
}

function findLyricsBrowseId(node: unknown): string | undefined {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findLyricsBrowseId(item);
      if (found) return found;
    }
    return undefined;
  }
  if (!isRecord(node)) return undefined;
  const browse = node.browseEndpoint;
  if (isRecord(browse) && typeof browse.browseId === "string") {
    const ctx = browse.browseEndpointContextSupportedConfigs;
    const music = isRecord(ctx) ? ctx.browseEndpointContextMusicConfig : undefined;
    const pageType = isRecord(music) && typeof music.pageType === "string" ? music.pageType : "";
    if (pageType === "MUSIC_PAGE_TYPE_TRACK_LYRICS" || browse.browseId.startsWith("MPLY")) {
      return browse.browseId;
    }
  }
  for (const value of Object.values(node)) {
    const found = findLyricsBrowseId(value);
    if (found) return found;
  }
  return undefined;
}

function collectShelves(node: unknown, acc: Record<string, unknown>[]): void {
  if (Array.isArray(node)) {
    for (const item of node) collectShelves(item, acc);
    return;
  }
  if (!isRecord(node)) return;
  const shelf = node.musicDescriptionShelfRenderer;
  if (isRecord(shelf)) acc.push(shelf);
  for (const value of Object.values(node)) collectShelves(value, acc);
}

async function ytPost(url: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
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
        context: { client: CLIENT },
        ...body,
      }),
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err;
    throw new YoutubeLyricsError("YouTube sözleri alınamadı. Ağ hatası.");
  }
  if (!res.ok) {
    throw new YoutubeLyricsError("YouTube sözleri alınamadı.");
  }
  return res.json();
}

export async function fetchYouTubeMusicLyrics(
  videoId: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const next = await ytPost(NEXT_URL, { videoId }, signal);
  const browseId = findLyricsBrowseId(next);
  if (!browseId) return null;

  const browse = await ytPost(BROWSE_URL, { browseId }, signal);
  const shelves: Record<string, unknown>[] = [];
  collectShelves(browse, shelves);
  for (const shelf of shelves) {
    const text = readText(shelf.description).trim();
    if (text) return text;
  }
  return null;
}
