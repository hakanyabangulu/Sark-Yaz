import { NextResponse } from "next/server";
import { fetchLrclibLyrics, linesFromPlain, LyricsError } from "@/lib/lrclib";
import { errorResponseSchema, lyricsResponseSchema } from "@/lib/schemas";
import { fetchYouTubeMusicLyrics, YoutubeLyricsError } from "@/lib/yt-lyrics";

export const runtime = "nodejs";

function jsonError(message: string, status: number) {
  return NextResponse.json(errorResponseSchema.parse({ error: message }), { status });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const title = searchParams.get("title");
  const artist = searchParams.get("artist");
  const durationRaw = searchParams.get("duration");
  const youtubeId = searchParams.get("youtubeId")?.trim() || undefined;

  if (!title || !artist) {
    return jsonError("title ve artist parametreleri gerekli.", 400);
  }

  let duration: number | undefined;
  if (durationRaw) {
    const n = Number(durationRaw);
    if (!Number.isFinite(n)) {
      return jsonError("duration sayı olmalı.", 400);
    }
    duration = n;
  }

  try {
    const fromLib = await fetchLrclibLyrics(title, artist, duration);
    if (fromLib) {
      return NextResponse.json(
        lyricsResponseSchema.parse({
          lyrics: fromLib.lyrics,
          synced: fromLib.synced,
          source: "lrclib",
        }),
      );
    }

    if (youtubeId) {
      const text = await fetchYouTubeMusicLyrics(youtubeId, request.signal);
      if (text) {
        const lyrics = linesFromPlain(text, duration);
        if (lyrics.length > 0) {
          return NextResponse.json(
            lyricsResponseSchema.parse({
              lyrics,
              synced: false,
              source: "youtube",
            }),
          );
        }
      }
    }

    return jsonError(
      "Bu parçada söz yok. YouTube Music ve LRCLIB kayıt tutmamış. Bilinen bir şarkı dene.",
      404,
    );
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return jsonError("Söz isteği iptal edildi.", 400);
    }
    const message =
      err instanceof LyricsError || err instanceof YoutubeLyricsError
        ? err.message
        : "Sözler alınamadı. Ağ hatası veya söz kaynağı erişilemiyor.";
    return jsonError(message, 502);
  }
}
