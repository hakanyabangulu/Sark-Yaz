"use client";

import type { Gate, LyricLine } from "@/types";

function CurrentLine({
  text,
  cursor,
  wrong,
}: {
  text: string;
  cursor: number;
  wrong: boolean;
}) {
  return (
    <p className="text-center font-display text-3xl leading-snug tracking-tight text-ink sm:text-4xl lg:text-5xl">
      <span className="text-teal">{text.slice(0, cursor)}</span>
      <span
        className={`caret-pulse mx-0.5 inline-block min-w-[0.55em] rounded-md px-1 ${
          wrong ? "shake bg-rose text-white" : "bg-gold text-gold-fg"
        }`}
      >
        {text[cursor] === " " ? "\u00a0" : (text[cursor] ?? "\u00a0")}
      </span>
      <span className="text-muted/70">{text.slice(cursor + 1)}</span>
    </p>
  );
}

function gateCopy(gate: Gate, paused: boolean): { title: string; hint: string } | null {
  if (paused) return { title: "Duraklatıldı", hint: "F2 ile devam" };
  if (gate === "intro") return { title: "Giriş çalıyor", hint: "Söyleyen satır gelince yazmaya başla" };
  if (gate === "waiting-music") return { title: "Sıradaki söz bekleniyor", hint: "Müzik yetişince devam" };
  if (gate === "waiting-typer") return { title: "Müzik seni bekliyor", hint: "Satırı bitir, şarkı devam eder" };
  if (gate === "idle") return { title: "Hazır mısın?", hint: "Sözler müzikle birlikte gelir" };
  if (gate === "finished") return { title: "Bitti", hint: "Şarkı sözlerini yazdın" };
  return null;
}

export function LyricStage({
  lines,
  lineIndex,
  cursor,
  gate,
  paused,
  wrong,
  wrongTick,
  inputProps,
  focused,
  onStart,
  canStart,
}: {
  lines: LyricLine[];
  lineIndex: number;
  cursor: number;
  gate: Gate;
  paused: boolean;
  wrong: boolean;
  wrongTick: number;
  inputProps: React.InputHTMLAttributes<HTMLInputElement> & { ref: React.Ref<HTMLInputElement> };
  focused: boolean;
  onStart: () => void;
  canStart: boolean;
}) {
  const copy = gateCopy(gate, paused);
  const prev = lines[lineIndex - 1];
  const current = lines[lineIndex];
  const next = lines[lineIndex + 1];
  const after = lines[lineIndex + 2];
  const showCurrent = Boolean(current) && gate !== "idle" && gate !== "intro";
  const waiting = gate === "waiting-typer";

  return (
    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] border border-line/70 bg-panel/70">
      <input {...inputProps} className={`${inputProps.className ?? ""} ${gate === "idle" ? "pointer-events-none" : ""}`} />

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8 sm:px-10">
        {lines.length === 0 ? (
          <p className="text-sm text-muted">Söz yok.</p>
        ) : (
          <div className="flex w-full max-w-4xl flex-col items-center gap-5">
            <p className="min-h-[1.5rem] text-center text-sm text-muted/80">{prev?.text ?? "\u00a0"}</p>

            <div
              key={`${lineIndex}-${wrongTick}`}
              className={`w-full rounded-3xl px-4 py-6 sm:px-8 ${
                waiting ? "bg-gold/10 ring-1 ring-gold/30" : showCurrent ? "bg-white/5" : ""
              }`}
            >
              {showCurrent && current ? (
                <CurrentLine text={current.text} cursor={cursor} wrong={wrong} />
              ) : (
                <p className="text-center font-display text-2xl text-muted/80 sm:text-3xl">
                  {gate === "intro" ? "Giriş…" : (current?.text ?? "—")}
                </p>
              )}
            </div>

            <p className="min-h-[1.5rem] text-center text-base text-muted/55">{next?.text ?? "\u00a0"}</p>
            <p className="min-h-[1.25rem] text-center text-sm text-muted/35">{after?.text ?? "\u00a0"}</p>
          </div>
        )}
      </div>

      {copy && gate !== "idle" ? (
        <div
          className={`border-t px-5 py-3 text-center ${
            waiting ? "border-gold/25 bg-gold/10 text-gold" : "border-line/60 text-muted"
          }`}
        >
          <p className="text-sm font-medium">{copy.title}</p>
          <p className="text-[11px] opacity-80">{copy.hint}</p>
        </div>
      ) : null}

      {gate === "idle" ? (
        <div className="absolute inset-0 z-20 grid place-items-center bg-[#0a0908]/55 backdrop-blur-[3px]">
          <div className="rise flex flex-col items-center px-6 text-center">
            <p className="font-display text-3xl text-ink">Hazır mısın?</p>
            <p className="mt-2 max-w-sm text-sm text-muted">
              Müzik çalarken sözleri yaz. Yetişemezsen şarkı seni bekler.
            </p>
            <button
              type="button"
              disabled={!canStart}
              onClick={onStart}
              className="mt-6 rounded-full bg-gold px-10 py-3 text-sm font-semibold text-gold-fg transition hover:brightness-110 disabled:opacity-40"
            >
              {canStart ? "Başla" : "Oynatıcı hazırlanıyor…"}
            </button>
          </div>
        </div>
      ) : null}

      {!focused && gate !== "idle" && gate !== "finished" ? (
        <button
          type="button"
          onClick={() => (inputProps.ref as React.RefObject<HTMLInputElement | null>).current?.focus()}
          className="absolute bottom-16 left-1/2 z-10 -translate-x-1/2 rounded-full border border-line bg-panel/95 px-3 py-1 text-xs text-muted"
        >
          Yazmak için tıkla
        </button>
      ) : null}
    </section>
  );
}
