import type { KeystrokeEvent, SessionMetrics } from "@/types";

const CONSISTENCY_CAP_MS = 1500;

function consistencyOf(events: KeystrokeEvent[]): number | null {
  const gaps = events
    .filter((e) => e.correct && e.latency > 0 && e.latency < CONSISTENCY_CAP_MS)
    .map((e) => e.latency);
  if (gaps.length < 6) return null;
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (mean <= 0) return null;
  const variance = gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length;
  const cv = Math.sqrt(variance) / mean;
  return Math.max(0, Math.min(100, Math.round((1 - cv) * 100)));
}

export function computeMetrics(events: KeystrokeEvent[], durationMs: number): SessionMetrics {
  const total = events.length;
  const correct = events.filter((e) => e.correct).length;
  const min = Math.max(durationMs, 1000) / 60000;
  return {
    wpm: correct / 5 / min,
    grossWpm: total / 5 / min,
    cpm: correct / min,
    accuracy: total ? (correct / total) * 100 : 100,
    errors: total - correct,
    durationMs,
    consistency: consistencyOf(events),
  };
}
