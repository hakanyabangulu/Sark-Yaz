import { NextResponse } from "next/server";
import { classifyLevel, countByLevel, lookupKnownLevel } from "@/lib/cefr";
import { parseLanguageFilter, trackMatchesLanguage } from "@/lib/language";
import { fetchLyricsSample } from "@/lib/lrclib";
import { errorResponseSchema, youtubeSearchResponseSchema } from "@/lib/schemas";
import { searchYouTubeMusic, YoutubeSearchError } from "@/lib/youtube-search";
import type { Song } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_RESULTS = 20;

function jsonError(message: string, status: number) {
  return NextResponse.json(errorResponseSchema.parse({ error: message }), { status });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";
  const language = parseLanguageFilter(searchParams.get("lang"));

  if (query.length < 2) {
    return jsonError("En az 2 karakter yazın.", 400);
  }

  try {
    const hits = await searchYouTubeMusic(query, request.signal, language);
    const inspected = await Promise.all(
      hits.map(async (hit) => {
        const knownEnglish = language === "en" ? lookupKnownLevel(hit.title, hit.artist) : null;
        let sample: string | null = null;
        if (language !== "all" && !knownEnglish) {
          sample = await fetchLyricsSample(hit.title, hit.artist, request.signal);
          if (!trackMatchesLanguage(language, hit.title, hit.artist, sample)) return null;
        }

        const song: Song = {
          id: `yt:${hit.youtubeId}`,
          title: hit.title,
          artist: hit.artist,
          level: classifyLevel(hit.title, hit.artist, sample),
          file: "",
          duration: hit.duration,
          youtubeId: hit.youtubeId,
          source: "youtube",
          thumbnail: hit.thumbnail,
          language: language === "all" ? undefined : language,
        };
        return song;
      }),
    );

    const results = inspected.filter((item): item is Song => item !== null).slice(0, MAX_RESULTS);

    return NextResponse.json(
      youtubeSearchResponseSchema.parse({
        results,
        counts: countByLevel(results),
      }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return jsonError("Arama iptal edildi.", 400);
    }
    const message =
      err instanceof YoutubeSearchError
        ? err.message
        : "YouTube araması başarısız. İnternet bağlantınızı kontrol edin.";
    return jsonError(message, 502);
  }
}
