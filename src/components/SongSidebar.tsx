"use client";

import { LoaderCircle, Music2, Search } from "lucide-react";
import { LanguageSelect } from "@/components/LanguageSelect";
import { filterMeta, type LanguageFilter } from "@/lib/language";
import { LEVELS, type Level, type Song } from "@/types";

type LevelFilter = Level | "all";

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function SongSidebar({
  songLang,
  onSongLang,
  levelFilter,
  onLevel,
  onAllLevels,
  query,
  onQuery,
  searching,
  counts,
  grouped,
  visible,
  ytLoading,
  ytError,
  ytCount,
  selectedId,
  onSelectSong,
}: {
  songLang: LanguageFilter;
  onSongLang: (next: LanguageFilter) => void;
  levelFilter: LevelFilter;
  onLevel: (next: Level) => void;
  onAllLevels: () => void;
  query: string;
  onQuery: (next: string) => void;
  searching: boolean;
  counts: Record<Level, number>;
  grouped: Array<{ level: Level; songs: Song[] }>;
  visible: Song[];
  ytLoading: boolean;
  ytError: string | null;
  ytCount: number;
  selectedId: string | undefined;
  onSelectSong: (song: Song) => void;
}) {
  const langLabel = filterMeta(songLang).label;
  const emptyMessage = searching
    ? ytLoading
      ? "YouTube’da aranıyor…"
      : (ytError ?? `${langLabel} sonuç yok. Başka seviye / Tümü, veya bu dilde başlık dene.`)
    : "Bu seviyede şarkı yok. YouTube’da aramak için en az 2 harf yaz.";

  function renderSongButton(item: Song) {
    const selected = selectedId === item.id;
    const fromYt = item.source === "youtube";
    return (
      <button
        type="button"
        onClick={() => onSelectSong(item)}
        className={`flex w-full items-center gap-3 rounded-2xl border px-2.5 py-2.5 text-left transition ${
          selected ? "border-gold/40 bg-gold/10" : "border-transparent hover:border-line hover:bg-white/4"
        }`}
      >
        {item.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
        ) : (
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold/12 text-gold">
            <Music2 className="h-4 w-4" />
          </div>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-ink">{item.title}</span>
            {fromYt ? (
              <span className="shrink-0 rounded bg-line/80 px-1 py-px text-[9px] uppercase tracking-wide text-muted">
                YT
              </span>
            ) : null}
          </span>
          <span className="mt-0.5 flex items-center gap-2 text-xs text-muted">
            <span className="truncate">{item.artist}</span>
            {item.duration ? <span className="shrink-0">{formatTime(item.duration)}</span> : null}
          </span>
        </span>
        {levelFilter === "all" ? (
          <span className="shrink-0 rounded-full border border-gold/25 bg-gold/8 px-2 py-0.5 text-[10px] font-medium text-gold">
            {item.level}
          </span>
        ) : null}
      </button>
    );
  }

  return (
    <aside className="flex min-h-0 flex-col overflow-visible rounded-[28px] border border-line/70 bg-panel/70 p-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">Dil</p>
      <LanguageSelect value={songLang} onChange={onSongLang} />

      <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.18em] text-muted">Seviye</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {LEVELS.map((item) => {
          const active = item === levelFilter;
          const count = counts[item];
          return (
            <button
              key={item}
              type="button"
              onClick={() => onLevel(item)}
              className={`rounded-full px-2.5 py-1 text-[13px] ${
                active ? "bg-gold text-gold-fg" : "border border-line text-muted hover:text-ink"
              }`}
            >
              {item}
              {searching || count > 0 ? (
                <span className={`ml-1 text-[10px] ${active ? "text-gold-fg/70" : "text-muted"}`}>{count}</span>
              ) : null}
            </button>
          );
        })}
        {searching ? (
          <button
            type="button"
            onClick={onAllLevels}
            className={`rounded-full px-2.5 py-1 text-[13px] ${
              levelFilter === "all" ? "bg-gold text-gold-fg" : "border border-line text-muted hover:text-ink"
            }`}
          >
            Tümü
          </button>
        ) : null}
      </div>

      <label className="relative mt-5 block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder={`${langLabel} şarkı veya sanatçı ara`}
          className="w-full rounded-2xl border border-line bg-black/25 py-2.5 pl-10 pr-3 text-sm text-ink outline-none placeholder:text-muted focus:border-gold/50"
        />
      </label>
      <p className="mt-2 text-[11px] text-muted">
        {searching
          ? `YouTube Music · ${langLabel}${ytLoading ? " · aranıyor" : ytCount ? ` · ${ytCount} sonuç` : ""}`
          : "Dil seç, 2 harf yaz — YouTube Music arar."}
      </p>

      {ytError && searching ? (
        <p className="mt-3 rounded-2xl border border-gold/25 bg-gold/8 px-3 py-2 text-xs text-gold">{ytError}</p>
      ) : null}

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
        {ytLoading && searching && ytCount === 0 && visible.length === 0 ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-3 py-8 text-sm text-muted">
            <LoaderCircle className="h-4 w-4 animate-spin" />
            YouTube’da aranıyor…
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line px-3 py-6 text-center text-sm text-muted">
            {emptyMessage}
          </div>
        ) : levelFilter === "all" ? (
          <div className="space-y-4">
            {grouped.map((group) => (
              <section key={group.level}>
                <p className="mb-1.5 px-1 text-[10px] uppercase tracking-[0.16em] text-muted">{group.level}</p>
                <ul className="space-y-1">
                  {group.songs.map((item) => (
                    <li key={item.id}>{renderSongButton(item)}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <ul className="space-y-1">
            {visible.map((item) => (
              <li key={item.id}>{renderSongButton(item)}</li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
