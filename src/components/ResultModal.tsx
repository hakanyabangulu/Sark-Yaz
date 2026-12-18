"use client";

import { useEffect, useRef } from "react";
import { mergeKeyStats, weakKeys } from "@/engine/keyStats";
import { glyphName } from "@/engine/turkish";
import type { KeystrokeEvent, SessionMetrics } from "@/types";
import { fmtTime } from "./StatsBar";

export function ResultModal({
  m,
  events,
  pauses,
  title,
  onRetry,
  onExit,
}: {
  m: SessionMetrics;
  events: KeystrokeEvent[];
  pauses: number;
  title: string;
  onRetry: () => void;
  onExit: () => void;
}) {
  const weak = weakKeys(mergeKeyStats({}, events), 5, 1).filter((w) => w.errorRate > 0);
  const primary = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onRetry();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onRetry]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="result-title"
        className="rise w-full max-w-md rounded-[28px] border border-line/80 bg-panel p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
      >
        <h2 id="result-title" className="font-display text-2xl text-ink">
          {title}
        </h2>
        <p className="mt-1 text-sm text-muted">Şarkı sözlerini yazmayı bitirdin.</p>
        <div className="my-4 grid grid-cols-3 gap-2 text-center">
          {(
            [
              ["WPM", Math.round(m.wpm)],
              ["İsabet", `%${Math.round(m.accuracy)}`],
              ["Akıcılık", m.consistency ?? "–"],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-zinc-950/50 py-3">
              <div className="text-2xl font-bold tabular-nums">{v}</div>
              <div className="text-xs text-muted">{k}</div>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted">
          {m.errors} hata · brüt {Math.round(m.grossWpm)} WPM · {fmtTime(m.durationMs)} · müzik {pauses} kez bekledi
        </p>
        {weak.length > 0 && (
          <p className="mt-3 text-sm text-ink">
            Zorlanan tuşlar:{" "}
            {weak.map((w) => (
              <b key={w.key} className="mx-0.5 rounded bg-rose/20 px-1.5 py-0.5 font-mono text-rose">
                {glyphName(w.key)}
              </b>
            ))}
          </p>
        )}
        <p className="mt-4 text-xs text-muted">Esc ile tekrar.</p>
        <div className="mt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={onExit}
            className="rounded-xl border border-line px-3 py-2 text-sm text-muted hover:text-ink"
          >
            Çık
          </button>
          <button
            type="button"
            ref={primary}
            onClick={onRetry}
            className="rounded-xl bg-gold px-3 py-2 text-sm font-medium text-gold-fg"
          >
            Tekrar
          </button>
        </div>
      </div>
    </div>
  );
}
