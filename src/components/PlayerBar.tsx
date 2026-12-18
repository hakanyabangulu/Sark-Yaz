"use client";

import { AlertCircle, FileAudio, Music2, Pause, Play } from "lucide-react";
import type { Song } from "@/types";

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function PlayerBar({
  song,
  playing,
  currentTime,
  duration,
  audioError,
  useYouTube,
  waitingTyper,
  onToggle,
  onSeek,
  onPickFile,
  fileInputRef,
  onFile,
  audioRef,
  audioSrc,
  useLocal,
}: {
  song: Song;
  playing: boolean;
  currentTime: number;
  duration: number;
  audioError: string | null;
  useYouTube: boolean;
  waitingTyper: boolean;
  onToggle: () => void;
  onSeek: (time: number) => void;
  onPickFile: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFile: (file: File) => void;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  audioSrc?: string;
  useLocal: boolean;
}) {
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <section className="rounded-[28px] border border-line/70 bg-panel/70">
      {useLocal ? <audio ref={audioRef} src={audioSrc} preload="metadata" /> : null}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/mp4,audio/wav,audio/ogg,.mp3,.m4a,.wav,.ogg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />

      <div className="flex items-center gap-4 px-4 py-3 sm:px-5">
        {song.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={song.thumbnail} alt="" className="h-12 w-12 shrink-0 rounded-2xl object-cover" />
        ) : (
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold/15 text-gold">
            <Music2 className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate font-display text-lg text-ink">{song.title}</h2>
            {waitingTyper ? (
              <span className="shrink-0 rounded-full bg-gold px-2 py-0.5 text-[10px] font-semibold text-gold-fg">
                Bekliyor
              </span>
            ) : null}
          </div>
          <p className="truncate text-sm text-muted">
            {song.artist}
            <span className="mx-1.5 text-line">·</span>
            {song.level}
          </p>
        </div>

        {useYouTube ? (
          <div className="relative h-14 w-[6.5rem] shrink-0 overflow-hidden rounded-xl bg-black sm:h-16 sm:w-28">
            <div id={`yt-host-${song.id}`} className="h-full w-full" />
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-3 border-t border-line/50 px-4 py-2.5 sm:px-5">
        <button
          type="button"
          onClick={onToggle}
          aria-label={playing ? "Duraklat" : "Oynat"}
          className="grid h-9 w-9 place-items-center rounded-full bg-gold text-gold-fg transition hover:brightness-110"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
        </button>
        <span className="w-10 text-right font-mono text-[11px] text-muted">{formatTime(currentTime)}</span>
        <input
          type="range"
          min={0}
          max={Math.max(1, duration)}
          step={0.1}
          value={Math.min(currentTime, duration)}
          aria-label="İlerleme"
          onChange={(e) => onSeek(Number(e.target.value))}
          className="h-1.5 flex-1 cursor-pointer accent-gold"
          style={{ backgroundSize: `${progress * 100}% 100%` }}
        />
        <span className="w-10 font-mono text-[11px] text-muted">{formatTime(duration)}</span>
        <button
          type="button"
          onClick={onPickFile}
          className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[11px] text-muted hover:border-gold/40 hover:text-gold"
        >
          <FileAudio className="h-3.5 w-3.5" />
          MP3
        </button>
      </div>
      {audioError ? (
        <p className="flex items-start gap-2 px-5 pb-3 text-sm text-rose">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {audioError}
        </p>
      ) : null}
    </section>
  );
}
