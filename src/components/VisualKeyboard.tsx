"use client";

import { useEffect, useState } from "react";
import { FINGER_LABEL, KEYS, guideFor, type Finger, type KeyDef } from "@/data/keyboard";
import { coachHint } from "@/engine/coach";
import { trUpper } from "@/engine/turkish";
import { HandsGuide } from "./HandsGuide";

const COLORS: Record<Finger, string> = {
  L_PINKY: "bg-rose-200 text-rose-950",
  L_RING: "bg-orange-200 text-orange-950",
  L_MIDDLE: "bg-yellow-200 text-yellow-950",
  L_INDEX: "bg-lime-200 text-lime-950",
  R_INDEX: "bg-sky-200 text-sky-950",
  R_MIDDLE: "bg-indigo-200 text-indigo-950",
  R_RING: "bg-violet-200 text-violet-950",
  R_PINKY: "bg-fuchsia-200 text-fuchsia-950",
  THUMB: "bg-slate-200 text-slate-900",
};

const INDENT = [0, 1.35, 1.7, 0, 0];
const UNIT = 2.55;

const isLetter = (c: string) => /\p{L}/u.test(c);

function faceOf(k: KeyDef, latch: boolean) {
  if (k.char === "ı" || k.char === "i") return k.char;
  if (latch && k.shiftChar && k.char && !isLetter(k.char)) return k.shiftChar;
  if (k.label) return k.label;
  if (k.char.trim()) return trUpper(k.char);
  return "";
}

export function VisualKeyboard({
  target,
  feedback,
  onType,
  compact,
}: {
  target?: string;
  feedback: { code: string; correct: boolean } | null;
  onType: (char: string, code: string) => void;
  compact?: boolean;
}) {
  const guide = target ? guideFor(target) : null;
  const shiftCode = guide?.shift ? (guide.shiftFinger === "R_PINKY" ? "ShiftRight" : "ShiftLeft") : null;
  const [latch, setLatch] = useState(false);
  useEffect(() => {
    setLatch(false);
  }, [target]);

  const hotFingers: Finger[] = [];
  if (guide) hotFingers.push(guide.key.finger);
  if (guide?.shift) hotFingers.push(guide.shiftFinger);

  const cell = (k: KeyDef) => {
    const isTarget = guide?.key.code === k.code || k.code === shiftCode;
    const fb = feedback?.code === k.code ? (feedback.correct ? "ok" : "bad") : null;
    const bg = fb === "ok" ? "bg-emerald-500 text-white" : fb === "bad" ? "bg-red-500 text-white" : COLORS[k.finger];
    const specialI = k.char === "ı" || k.char === "i";
    const corner = !specialI && !latch && k.shiftChar && (k.row === 0 || (k.char && !isLetter(k.char)));
    const ch = latch && k.shiftChar ? k.shiftChar : k.char;
    return (
      <button
        key={k.code}
        type="button"
        tabIndex={-1}
        style={{ width: `${(k.width ?? 1) * UNIT}rem` }}
        aria-label={`${k.label ?? (k.char === " " ? "boşluk" : k.char)}, ${FINGER_LABEL[k.finger]}`}
        aria-pressed={k.isShift ? latch : undefined}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (k.isShift) {
            setLatch((v) => !v);
            return;
          }
          if (!ch) return;
          onType(ch, k.code);
          setLatch(false);
        }}
        className={`relative flex h-10 shrink-0 touch-manipulation items-center justify-center rounded-lg border border-black/10 text-sm font-semibold shadow-[inset_0_-2px_0_rgba(0,0,0,0.18)] transition duration-150 ease-out active:translate-y-px ${bg} ${fb === "bad" ? "shake" : ""} ${isTarget || (latch && k.isShift) ? "z-10 -translate-y-1 shadow-lg ring-4 ring-gold" : ""}`}
      >
        <span
          key={fb === "ok" ? `${k.code}-ok` : k.code}
          className={fb === "ok" ? "pop inline-flex items-center justify-center" : "inline-flex items-center justify-center"}
        >
          {specialI ? (
            <>
              <span className="absolute right-1 top-0.5 text-[9px] opacity-70">{k.shiftChar}</span>
              <span className="font-mono text-base normal-case">{k.char}</span>
            </>
          ) : (
            faceOf(k, latch)
          )}
          {corner && <span className="absolute right-1 top-0.5 text-[9px] opacity-60">{k.shiftChar}</span>}
          {k.isHomeBump && <span className="absolute bottom-1 h-0.5 w-4 rounded bg-current opacity-60" />}
        </span>
      </button>
    );
  };

  const glyph = !target ? "…" : target === " " ? "boşluk" : target;
  const hint = target ? coachHint(target) : null;

  return (
    <div className="rounded-3xl border border-line/80 bg-panel/80 p-4">
      <div className="mb-3 text-center">
        <div
          key={glyph}
          className={`glyph font-mono font-semibold tracking-tight ${glyph === "boşluk" ? "text-2xl" : "text-5xl"}`}
        >
          {glyph}
        </div>
        <div className="mt-1 text-sm text-muted">
          {guide ? (
            <>
              <b className="text-ink">{FINGER_LABEL[guide.key.finger]}</b>
              {guide.shift && (
                <>
                  {" "}
                  ve <b className="text-ink">{FINGER_LABEL[guide.shiftFinger]}</b> birlikte
                </>
              )}
            </>
          ) : (
            "Sıradaki tuş burada"
          )}
        </div>
        {hint && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{hint}</p>}
      </div>
      {!compact ? (
        <div className="mb-4">
          <HandsGuide fingers={hotFingers} mark={glyph} />
        </div>
      ) : null}
      <div className="overflow-x-auto pb-1">
        <div className="mx-auto flex min-w-max select-none flex-col items-center gap-1">
          {[0, 1, 2, 3, 4].map((r) => (
            <div key={r} className="flex gap-1" style={{ marginLeft: `${INDENT[r]}rem` }}>
              {KEYS.filter((k) => k.row === r).map(cell)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
