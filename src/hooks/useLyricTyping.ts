"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isLayoutMismatch } from "@/engine/coach";
import {
  activeDuration,
  clearFeedback,
  createLyricSession,
  onPlayerTime,
  startSession,
  typeChar,
  type LyricSession,
  type PlayerAction,
} from "@/engine/lyricSession";
import { computeMetrics } from "@/engine/metrics";
import { playKey } from "@/engine/sound";
import type { KeystrokeEvent, LyricLine } from "@/types";

function streakOf(events: KeystrokeEvent[]) {
  let n = 0;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    if (!events[i]?.correct) break;
    n += 1;
  }
  return n;
}

type PlayerApi = {
  currentTime: number;
  playing: boolean;
  play: () => Promise<boolean> | boolean;
  pause: () => void;
  holdAt: (time: number) => void;
  releaseHold: () => void;
};

export function useLyricTyping(lines: LyricLine[], player: PlayerApi, sound: boolean) {
  const [state, setState] = useState<LyricSession>(() => createLyricSession(lines));
  const [now, setNow] = useState(() => Date.now());
  const [paused, setPaused] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [layoutWarn, setLayoutWarn] = useState(false);
  const [focused, setFocused] = useState(false);

  const stateRef = useRef(state);
  const soundRef = useRef(sound);
  const pausedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCode = useRef("Unknown");
  const deadRef = useRef(false);
  const lastEmit = useRef({ ch: "", t: 0 });
  const capsRef = useRef(false);
  const mismatchRef = useRef(0);
  const layoutDismissed = useRef(false);
  const playerRef = useRef(player);
  const linesKey = lines.map((l) => `${l.time}:${l.text}`).join("|");

  stateRef.current = state;
  soundRef.current = sound;
  playerRef.current = player;

  const applyAction = useCallback((action: PlayerAction, seekTo?: number) => {
    const p = playerRef.current;
    if (action === "play") {
      p.releaseHold();
      void p.play();
    } else if (action === "pause") {
      p.pause();
    } else if (action === "seek-pause" && seekTo !== undefined) {
      p.holdAt(seekTo);
    }
  }, []);

  const reset = useCallback(() => {
    const wasActive = stateRef.current.status !== "idle";
    mismatchRef.current = 0;
    layoutDismissed.current = false;
    lastEmit.current = { ch: "", t: 0 };
    deadRef.current = false;
    pausedRef.current = false;
    setPaused(false);
    setLayoutWarn(false);
    const next = createLyricSession(lines);
    stateRef.current = next;
    setState(next);
    setNow(Date.now());
    playerRef.current.releaseHold();
    if (wasActive) {
      playerRef.current.pause();
      playerRef.current.holdAt(0);
      playerRef.current.releaseHold();
    }
    if (inputRef.current) inputRef.current.value = "";
    inputRef.current?.focus();
  }, [lines]);

  useEffect(() => {
    reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linesKey]);

  const begin = useCallback(async () => {
    const s = stateRef.current;
    if (s.status !== "idle" || s.lines.length === 0) return;
    const played = await playerRef.current.play();
    if (!played) return;
    const tick = startSession(s, Date.now(), playerRef.current.currentTime);
    stateRef.current = tick.session;
    setState(tick.session);
    applyAction(tick.action, tick.seekTo);
    inputRef.current?.focus();
  }, [applyAction]);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.status !== "running") return;
    if (pausedRef.current) {
      pausedRef.current = false;
      setPaused(false);
      if (s.gate !== "waiting-typer") void playerRef.current.play();
      inputRef.current?.focus();
      return;
    }
    pausedRef.current = true;
    setPaused(true);
    playerRef.current.pause();
  }, []);

  const dismissLayout = useCallback(() => {
    layoutDismissed.current = true;
    setLayoutWarn(false);
  }, []);

  const emit = useCallback(
    (ch: string, code: string) => {
      const s = stateRef.current;
      if (!ch || pausedRef.current || s.status !== "running") return;
      const stamp = performance.now();
      if (lastEmit.current.ch === ch && stamp - lastEmit.current.t < 25) return;
      lastEmit.current = { ch, t: stamp };
      const tick = typeChar(s, ch, code || "Unknown", Date.now());
      if (tick.session === s) return;
      const expected = s.lines[s.lineIndex]?.text[s.cursor] ?? "";
      if (expected !== ch && isLayoutMismatch(expected, ch, code, capsRef.current)) {
        mismatchRef.current += 1;
        if (mismatchRef.current >= 2 && !layoutDismissed.current) setLayoutWarn(true);
      }
      if (soundRef.current) playKey(expected === ch);
      stateRef.current = tick.session;
      setState(tick.session);
      setNow(Date.now());
      applyAction(tick.action, tick.seekTo);
    },
    [applyAction],
  );

  useEffect(() => {
    if (state.status !== "running" || paused) return;
    const tick = onPlayerTime(stateRef.current, player.currentTime, Date.now());
    if (tick.session !== stateRef.current) {
      stateRef.current = tick.session;
      setState(tick.session);
    }
    applyAction(tick.action, tick.seekTo);
  }, [player.currentTime, player.playing, state.status, paused, applyAction]);

  useEffect(() => {
    if (state.status !== "running" || paused) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [state.status, paused]);

  useEffect(() => {
    if (!state.lastFeedback) return;
    const id = window.setTimeout(() => {
      const next = clearFeedback(stateRef.current);
      stateRef.current = next;
      setState(next);
    }, 170);
    return () => window.clearTimeout(id);
  }, [state.events.length]);

  useEffect(() => {
    const syncCaps = (e: KeyboardEvent) => {
      const next = e.getModifierState("CapsLock");
      capsRef.current = next;
      setCapsLock((c) => (c === next ? c : next));
    };
    const onKey = (e: KeyboardEvent) => {
      syncCaps(e);
      if (e.key === "F2" && !e.repeat) {
        if (e.defaultPrevented || stateRef.current.status !== "running") return;
        e.preventDefault();
        togglePause();
        return;
      }
      if ((e.key === "Tab" || e.key === "Escape") && !e.repeat) {
        if (e.defaultPrevented || stateRef.current.status === "idle") return;
        e.preventDefault();
        reset();
        return;
      }
      if (e.target === inputRef.current) return;
      if (e.target instanceof HTMLElement && e.target.closest("button, a, input, textarea, select")) return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (stateRef.current.status !== "running" || pausedRef.current) return;
      if (e.key === "Dead") {
        deadRef.current = true;
        pendingCode.current = e.code;
        inputRef.current?.focus();
        return;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        emit(e.key, e.code);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", syncCaps);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", syncCaps);
    };
  }, [emit, reset, togglePause]);

  const elapsed = activeDuration(state, now);
  const line = state.lines[state.lineIndex];
  const target = line && state.cursor < line.text.length ? line.text[state.cursor] : undefined;

  const inputProps = {
    ref: inputRef,
    type: "text" as const,
    autoCapitalize: "none" as const,
    autoCorrect: "off" as const,
    autoComplete: "off" as const,
    spellCheck: false as const,
    "aria-label": "Söz yazma alanı",
    tabIndex: -1,
    className: "capture-input",
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      const native = e.nativeEvent;
      if (native.repeat) {
        e.preventDefault();
        return;
      }
      if (native.metaKey || native.ctrlKey || native.altKey) return;
      if (native.key === "Backspace") {
        e.preventDefault();
        return;
      }
      if (native.key === "Dead") {
        deadRef.current = true;
        pendingCode.current = native.code;
        return;
      }
      if (native.key === "Tab" || native.key === "Escape" || native.key === "F2") return;
      if (deadRef.current) {
        deadRef.current = false;
        pendingCode.current = native.code;
        if (native.key.length === 1 && native.key !== " ") {
          e.preventDefault();
          emit(native.key, native.code);
        }
        return;
      }
      if (native.key.length === 1) {
        e.preventDefault();
        emit(native.key, native.code);
      }
    },
    onInput: (e: React.FormEvent<HTMLInputElement>) => {
      const el = e.currentTarget;
      const value = el.value;
      el.value = "";
      if (!value) return;
      for (const ch of value) emit(ch, pendingCode.current || "Unknown");
      deadRef.current = false;
    },
    onCompositionEnd: (e: React.CompositionEvent<HTMLInputElement>) => {
      deadRef.current = false;
      if (e.data) {
        for (const ch of e.data) emit(ch, pendingCode.current || "Unknown");
      }
      if (inputRef.current) inputRef.current.value = "";
    },
  };

  return {
    state,
    reset,
    begin,
    metrics: computeMetrics(state.events, elapsed),
    elapsed,
    paused,
    togglePause,
    capsLock,
    layoutWarn,
    dismissLayout,
    focused,
    inputProps,
    typeChar: emit,
    focusInput: () => inputRef.current?.focus(),
    streak: streakOf(state.events),
    target,
    currentLine: line,
  };
}
