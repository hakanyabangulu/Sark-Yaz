import type { SessionMetrics } from "@/types";

export const fmtTime = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function StatsBar({
  m,
  timeMs,
  started,
  speedReady,
  pauses,
  streak,
}: {
  m: SessionMetrics;
  timeMs: number;
  started: boolean;
  speedReady: boolean;
  pauses: number;
  streak: number;
}) {
  const items: [string, string][] = [
    ["WPM", speedReady ? String(Math.round(m.wpm)) : "–"],
    ["İsabet", started ? `%${Math.round(m.accuracy)}` : "–"],
    ["Hata", started ? String(m.errors) : "–"],
    ["Seri", started ? String(streak) : "–"],
    ["Bekleme", started ? String(pauses) : "–"],
    ["Süre", fmtTime(timeMs)],
  ];
  return (
    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
      {items.map(([k, v]) => (
        <div key={k} className="rounded-2xl border border-line/60 bg-panel/60 px-1 py-2.5 text-center">
          <div className="text-base font-semibold tabular-nums text-ink sm:text-lg">{v}</div>
          <div className="text-[10px] uppercase tracking-wide text-muted">{k}</div>
        </div>
      ))}
    </div>
  );
}
