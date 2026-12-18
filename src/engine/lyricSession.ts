import type { Gate, KeystrokeEvent, LyricLine, SessionStatus } from "@/types";
import { charOffset } from "./lyrics";

const EDGE = 0.08;

export type PlayerAction = "none" | "play" | "pause" | "seek-pause";

export type LyricSession = {
  lines: LyricLine[];
  lineIndex: number;
  cursor: number;
  status: SessionStatus;
  gate: Gate;
  startedAt: number | null;
  endedAt: number | null;
  activeMs: number;
  lastActiveAt: number | null;
  events: KeystrokeEvent[];
  lastFeedback: { code: string; correct: boolean } | null;
  musicPauses: number;
  lastFeedbackAt: number;
};

export type TickResult = {
  session: LyricSession;
  action: PlayerAction;
  seekTo?: number;
};

export function createLyricSession(lines: LyricLine[]): LyricSession {
  return {
    lines,
    lineIndex: 0,
    cursor: 0,
    status: "idle",
    gate: "idle",
    startedAt: null,
    endedAt: null,
    activeMs: 0,
    lastActiveAt: null,
    events: [],
    lastFeedback: null,
    musicPauses: 0,
    lastFeedbackAt: 0,
  };
}

function isTypingGate(gate: Gate): boolean {
  return gate === "typing" || gate === "waiting-typer";
}

function settleActive(s: LyricSession, now: number, nextGate: Gate): Pick<LyricSession, "activeMs" | "lastActiveAt"> {
  let activeMs = s.activeMs;
  if (s.lastActiveAt !== null && isTypingGate(s.gate)) {
    activeMs += Math.max(0, now - s.lastActiveAt);
  }
  return {
    activeMs,
    lastActiveAt: isTypingGate(nextGate) ? now : null,
  };
}

function currentLine(s: LyricSession): LyricLine | undefined {
  return s.lines[s.lineIndex];
}

function nextLine(s: LyricSession): LyricLine | undefined {
  return s.lines[s.lineIndex + 1];
}

function lineDone(s: LyricSession): boolean {
  const line = currentLine(s);
  return Boolean(line && s.cursor >= line.text.length);
}

function finish(s: LyricSession, now: number): LyricSession {
  const settled = settleActive(s, now, "finished");
  return {
    ...s,
    ...settled,
    status: "finished",
    gate: "finished",
    endedAt: now,
    lastFeedback: null,
  };
}

function advanceLine(s: LyricSession, now: number): LyricSession {
  const nextIndex = s.lineIndex + 1;
  if (nextIndex >= s.lines.length) return finish(s, now);
  const settled = settleActive(s, now, "typing");
  return {
    ...s,
    ...settled,
    lineIndex: nextIndex,
    cursor: 0,
    gate: "typing",
  };
}

export function startSession(s: LyricSession, now: number, time: number): TickResult {
  if (s.status !== "idle" || s.lines.length === 0) {
    return { session: s, action: "none" };
  }
  const first = s.lines[0];
  const gate: Gate = first && time + EDGE >= first.time ? "typing" : "intro";
  const settled = settleActive({ ...s, gate: "idle", lastActiveAt: null }, now, gate);
  return {
    session: {
      ...s,
      ...settled,
      status: "running",
      gate,
      startedAt: now,
    },
    action: "play",
  };
}

export function onPlayerTime(s: LyricSession, time: number, now: number): TickResult {
  if (s.status !== "running" || s.lines.length === 0) {
    return { session: s, action: "none" };
  }

  const line = currentLine(s);
  if (!line) return { session: finish(s, now), action: "pause" };

  const upcoming = nextLine(s);
  const done = lineDone(s);

  if (done) {
    if (!upcoming) return { session: finish(s, now), action: "pause" };
    if (time + EDGE >= upcoming.time) {
      return { session: advanceLine(s, now), action: s.gate === "waiting-typer" ? "play" : "none" };
    }
    if (s.gate !== "waiting-music") {
      const settled = settleActive(s, now, "waiting-music");
      return { session: { ...s, ...settled, gate: "waiting-music" }, action: "none" };
    }
    return { session: s, action: "none" };
  }

  if (time + EDGE < line.time) {
    if (s.gate !== "intro" && s.gate !== "waiting-music") {
      const settled = settleActive(s, now, "intro");
      return { session: { ...s, ...settled, gate: "intro" }, action: "none" };
    }
    return { session: s, action: "none" };
  }

  if (upcoming && time + EDGE >= upcoming.time) {
    if (s.gate !== "waiting-typer") {
      const settled = settleActive(s, now, "waiting-typer");
      return {
        session: {
          ...s,
          ...settled,
          gate: "waiting-typer",
          musicPauses: s.musicPauses + 1,
        },
        action: "seek-pause",
        seekTo: upcoming.time,
      };
    }
    return { session: s, action: "none" };
  }

  if (s.gate !== "typing") {
    const settled = settleActive(s, now, "typing");
    return { session: { ...s, ...settled, gate: "typing" }, action: "none" };
  }

  return { session: s, action: "none" };
}

export function typeChar(s: LyricSession, key: string, code: string, now: number): TickResult {
  if (s.status !== "running" || key.length !== 1) {
    return { session: s, action: "none" };
  }
  if (s.gate !== "typing" && s.gate !== "waiting-typer") {
    return { session: s, action: "none" };
  }

  const line = currentLine(s);
  if (!line || s.cursor >= line.text.length) {
    return { session: s, action: "none" };
  }

  const expected = line.text[s.cursor] ?? "";
  const correct = key === expected;
  const startedAt = s.startedAt ?? now;
  const t = now - startedAt;
  const prev = s.events[s.events.length - 1];
  const ev: KeystrokeEvent = {
    index: charOffset(s.lines, s.lineIndex, s.cursor),
    expected,
    typed: key,
    correct,
    t,
    latency: prev ? t - prev.t : 0,
  };

  const next: LyricSession = {
    ...s,
    startedAt,
    cursor: correct ? s.cursor + 1 : s.cursor,
    events: [...s.events, ev],
    lastFeedback: { code, correct },
    lastFeedbackAt: now,
  };

  if (correct && next.cursor >= line.text.length) {
    const upcoming = nextLine(next);
    if (!upcoming) {
      return { session: finish(next, now), action: "pause" };
    }
    if (s.gate === "waiting-typer") {
      return { session: advanceLine(next, now), action: "play" };
    }
    const settled = settleActive(next, now, "waiting-music");
    return { session: { ...next, ...settled, gate: "waiting-music" }, action: "none" };
  }

  return { session: next, action: "none" };
}

export function clearFeedback(s: LyricSession): LyricSession {
  if (!s.lastFeedback) return s;
  return { ...s, lastFeedback: null };
}

export function activeDuration(s: LyricSession, now: number): number {
  if (s.lastActiveAt !== null && isTypingGate(s.gate)) {
    return s.activeMs + Math.max(0, now - s.lastActiveAt);
  }
  return s.activeMs;
}
