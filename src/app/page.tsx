"use client";

import { useEffect, useMemo, useState } from "react";
import { LoaderCircle, Music2, Volume2, VolumeX } from "lucide-react";
import { LyricStage } from "@/components/LyricStage";
import { PlayerBar } from "@/components/PlayerBar";
import { ResultModal } from "@/components/ResultModal";
import { SongSidebar } from "@/components/SongSidebar";
import { StatsBar } from "@/components/StatsBar";
import { useLyricTyping } from "@/hooks/useLyricTyping";
import { useSongPlayer } from "@/hooks/useSongPlayer";
import { prepareLyricLines } from "@/engine/lyrics";
import { type LanguageFilter } from "@/lib/language";
import {
  errorResponseSchema,
  lyricsResponseSchema,
  songCatalogSchema,
  youtubeSearchResponseSchema,
} from "@/lib/schemas";
import { LEVELS, type Level, type LyricLine, type Song } from "@/types";
import songsJson from "@/data/songs.json";

const SONGS = songCatalogSchema.parse(songsJson);
type LevelFilter = Level | "all";

function sameTrack(a: Song, b: Song): boolean {
  if (a.youtubeId && b.youtubeId && a.youtubeId === b.youtubeId) return true;
  return a.title.toLowerCase() === b.title.toLowerCase() && a.artist.toLowerCase() === b.artist.toLowerCase();
}

function matchesQuery(item: Song, q: string): boolean {
  if (!q) return true;
  return item.title.toLowerCase().includes(q) || item.artist.toLowerCase().includes(q);
}

export default function Home() {
  const [songLang, setSongLang] = useState<LanguageFilter>("all");
  const [level, setLevel] = useState<Level>("A1");
  const [searchFilter, setSearchFilter] = useState<LevelFilter>("all");
  const [searchMode, setSearchMode] = useState(false);
  const [query, setQuery] = useState("");
  const [song, setSong] = useState<Song | null>(null);
  const [lyrics, setLyrics] = useState<LyricLine[] | null>(null);
  const [lyricsError, setLyricsError] = useState<string | null>(null);
  const [lyricsSynced, setLyricsSynced] = useState(true);
  const [ytResults, setYtResults] = useState<Song[]>([]);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);
  const [sound, setSound] = useState(true);

  const player = useSongPlayer(song);
  const typedLines = useMemo(() => prepareLyricLines(lyrics ?? []), [lyrics]);
  const typing = useLyricTyping(typedLines, player, sound);

  const q = query.trim().toLowerCase();
  const searching = q.length >= 2;
  if (searchMode !== searching) {
    setSearchMode(searching);
    if (searching) setSearchFilter("all");
  }
  const levelFilter: LevelFilter = searching ? searchFilter : level;

  useEffect(() => {
    if (!searching) return;
    const ac = new AbortController();
    const timer = window.setTimeout(() => {
      setYtLoading(true);
      setYtError(null);
      void (async () => {
        try {
          const res = await fetch(
            `/api/youtube/search?q=${encodeURIComponent(query.trim())}&lang=${songLang}`,
            { signal: ac.signal },
          );
          const data: unknown = await res.json();
          if (ac.signal.aborted) return;
          if (!res.ok) {
            const parsed = errorResponseSchema.safeParse(data);
            setYtResults([]);
            setYtError(parsed.success ? parsed.data.error : "YouTube araması başarısız.");
            return;
          }
          const parsed = youtubeSearchResponseSchema.safeParse(data);
          if (!parsed.success) {
            setYtResults([]);
            setYtError("Arama yanıtı bozuk JSON.");
            return;
          }
          setYtResults(parsed.data.results);
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
          setYtResults([]);
          setYtError("YouTube araması başarısız. Ağ hatası.");
        } finally {
          if (!ac.signal.aborted) setYtLoading(false);
        }
      })();
    }, 400);
    return () => {
      window.clearTimeout(timer);
      ac.abort();
    };
  }, [query, searching, songLang]);

  const merged = useMemo(() => {
    const local = SONGS.filter((item) => {
      if (songLang !== "all" && (item.language ?? "en") !== songLang) return false;
      return matchesQuery(item, q);
    });
    if (!searching) return local;
    const extra = ytResults.filter((item) => !local.some((row) => sameTrack(row, item)));
    return [...local, ...extra];
  }, [q, searching, ytResults, songLang]);

  const visible = useMemo(() => {
    return merged.filter((item) => levelFilter === "all" || item.level === levelFilter);
  }, [merged, levelFilter]);

  const grouped = useMemo(() => {
    return LEVELS.map((item) => ({
      level: item,
      songs: visible.filter((songItem) => songItem.level === item),
    })).filter((group) => group.songs.length > 0);
  }, [visible]);

  const counts = useMemo(() => {
    const next = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0 };
    for (const item of merged) next[item.level] += 1;
    return next;
  }, [merged]);

  function selectLevel(next: Level) {
    setLevel(next);
    setSearchFilter(next);
    if (!searching && song && song.level !== next) {
      setSong(null);
      setLyrics(null);
      setLyricsError(null);
      setLyricsSynced(true);
    }
  }

  function selectAll() {
    setSearchFilter("all");
  }

  function selectSongLang(next: LanguageFilter) {
    if (next === songLang) return;
    setSongLang(next);
    setYtResults([]);
    setYtError(null);
    setSong(null);
    setLyrics(null);
    setLyricsError(null);
    setLyricsSynced(true);
  }

  function selectSong(next: Song) {
    if (song?.id === next.id) return;
    setSong(next);
    setLevel(next.level);
    setLyrics(null);
    setLyricsError(null);
    setLyricsSynced(true);
  }

  useEffect(() => {
    if (!song) return;
    let cancelled = false;
    const params = new URLSearchParams({
      title: song.title,
      artist: song.artist,
      duration: String(song.duration),
    });
    if (song.youtubeId) params.set("youtubeId", song.youtubeId);

    void (async () => {
      try {
        const res = await fetch(`/api/lyrics?${params.toString()}`);
        const data: unknown = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          const parsed = errorResponseSchema.safeParse(data);
          setLyrics([]);
          setLyricsSynced(true);
          setLyricsError(parsed.success ? parsed.data.error : "Sözler alınamadı.");
          return;
        }
        const parsed = lyricsResponseSchema.safeParse(data);
        if (!parsed.success) {
          setLyrics([]);
          setLyricsSynced(true);
          setLyricsError("Söz yanıtı bozuk JSON.");
          return;
        }
        setLyrics(parsed.data.lyrics);
        setLyricsSynced(parsed.data.synced !== false);
        setLyricsError(null);
      } catch {
        if (!cancelled) {
          setLyrics([]);
          setLyricsSynced(true);
          setLyricsError("Sözler alınamadı. Ağ hatası veya söz kaynağı erişilemiyor.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [song]);

  const canStart = Boolean(song && typedLines.length > 0 && player.ready);
  const started = typing.state.status !== "idle";
  const speedReady = started && typing.elapsed > 1500;

  function handlePlayerToggle() {
    if (typing.state.status === "idle") {
      void typing.begin();
      return;
    }
    typing.togglePause();
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-2xl bg-gold text-gold-fg">
            <Music2 className="h-4 w-4" />
          </div>
          <div>
            <h1 className="font-display text-[1.7rem] italic leading-none tracking-tight text-ink">Şarkı Yaz</h1>
            <p className="mt-1 text-[11px] text-muted">Sözleri yaz · yetişemezsen müzik bekler</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSound((v) => !v)}
          aria-label={sound ? "Tuş sesini kapat" : "Tuş sesini aç"}
          className="grid h-9 w-9 place-items-center rounded-full border border-line/80 text-muted transition hover:border-gold/40 hover:text-gold"
        >
          {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 px-3 pb-4 lg:grid-cols-[19rem_minmax(0,1fr)] lg:overflow-hidden lg:px-4">
        <SongSidebar
          songLang={songLang}
          onSongLang={selectSongLang}
          levelFilter={levelFilter}
          onLevel={selectLevel}
          onAllLevels={selectAll}
          query={query}
          onQuery={setQuery}
          searching={searching}
          counts={counts}
          grouped={grouped}
          visible={visible}
          ytLoading={ytLoading}
          ytError={ytError}
          ytCount={ytResults.length}
          selectedId={song?.id}
          onSelectSong={selectSong}
        />

        <main className="flex min-h-[32rem] flex-col gap-3 lg:min-h-0 lg:overflow-hidden">
          {lyricsError ? (
            <p className="rounded-2xl border border-rose/30 bg-rose/10 px-3 py-2 text-sm text-rose">{lyricsError}</p>
          ) : null}
          {!lyricsSynced && lyrics && lyrics.length > 0 ? (
            <p className="rounded-2xl border border-line/70 px-3 py-2 text-xs text-muted">
              Sözler var, zaman damgası yok; satırlar süreye yayılır. Yetişemezsen müzik yine bekler.
            </p>
          ) : null}

          {song ? (
            <PlayerBar
              song={song}
              playing={player.playing}
              currentTime={player.currentTime}
              duration={player.duration}
              audioError={player.audioError}
              useYouTube={player.useYouTube}
              waitingTyper={typing.state.gate === "waiting-typer"}
              onToggle={handlePlayerToggle}
              onSeek={player.seekTo}
              onPickFile={player.pickFile}
              fileInputRef={player.fileInputRef}
              onFile={player.attachLocalFile}
              audioRef={player.audioRef}
              audioSrc={player.audioSrc}
              useLocal={player.useLocal}
            />
          ) : null}

          {song ? (
            <StatsBar
              m={typing.metrics}
              timeMs={typing.elapsed}
              started={started}
              speedReady={speedReady}
              pauses={typing.state.musicPauses}
              streak={typing.streak}
            />
          ) : null}

          {typing.capsLock ? (
            <p className="rounded-2xl border border-gold/30 bg-gold/10 px-3 py-2 text-sm text-gold">
              Caps Lock açık. Kapat, yoksa büyük/küçük harf kayar.
            </p>
          ) : null}
          {typing.layoutWarn ? (
            <p className="flex items-center justify-between gap-3 rounded-2xl border border-gold/30 bg-gold/10 px-3 py-2 text-sm text-gold">
              <span>Klavye düzeni Türkçe Q olmayabilir. Sistem Ayarları → Klavye → Türkçe - Q.</span>
              <button type="button" onClick={typing.dismissLayout} className="shrink-0 text-xs underline">
                Gizle
              </button>
            </p>
          ) : null}

          {!song ? (
            <section className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-[28px] border border-line/70 bg-panel/70 px-6 text-center">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gold/15 text-gold">
                <Music2 className="h-6 w-6" />
              </div>
              <p className="mt-4 font-display text-3xl text-ink">Bir şarkı seç</p>
              <p className="mt-2 max-w-md text-sm text-muted">
                Soldan dil seçip ara. Müzik çalarken sözleri yazarsın; yetişemezsen şarkı durur.
              </p>
            </section>
          ) : song && lyrics !== null && typedLines.length === 0 && !lyricsError ? (
            <section className="flex min-h-0 flex-1 items-center justify-center rounded-[28px] border border-dashed border-line bg-panel/70 px-6 text-center text-sm text-muted">
              Bu sözler Türkçe Q ile yazılamıyor (ör. Korece / Japonca hece). İngilizce veya Türkçe bir parça dene.
            </section>
          ) : lyrics !== null ? (
            <LyricStage
              lines={typedLines}
              lineIndex={typing.state.lineIndex}
              cursor={typing.state.cursor}
              gate={typing.state.gate}
              paused={typing.paused}
              wrong={typing.state.lastFeedback?.correct === false}
              wrongTick={typing.state.events.length}
              inputProps={typing.inputProps}
              focused={typing.focused}
              onStart={() => void typing.begin()}
              canStart={canStart}
            />
          ) : (
            <section className="flex min-h-0 flex-1 items-center justify-center rounded-[28px] border border-line/70 bg-panel/70 text-sm text-muted">
              <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
              Sözler yükleniyor…
            </section>
          )}
        </main>
      </div>

      {typing.state.status === "finished" ? (
        <ResultModal
          m={typing.metrics}
          events={typing.state.events}
          pauses={typing.state.musicPauses}
          title={song?.title ?? "Bitti"}
          onRetry={typing.reset}
          onExit={() => {
            typing.reset();
            setSong(null);
            setLyrics(null);
          }}
        />
      ) : null}
    </div>
  );
}
