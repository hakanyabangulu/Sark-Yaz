import type { KeyStatsMap, KeystrokeEvent } from "@/types";
import { trLower } from "./turkish";

export function mergeKeyStats(base: KeyStatsMap, events: KeystrokeEvent[]): KeyStatsMap {
  const out: KeyStatsMap = { ...base };
  for (const e of events) {
    const key = trLower(e.expected);
    const s = { ...(out[key] ?? { attempts: 0, errors: 0, totalLatency: 0, latencyCount: 0 }) };
    s.attempts++;
    if (!e.correct) s.errors++;
    else if (e.latency > 0) {
      s.totalLatency += e.latency;
      s.latencyCount++;
    }
    out[key] = s;
  }
  return out;
}

export interface WeakKey {
  key: string;
  attempts: number;
  errorRate: number;
  avgLatency: number;
  score: number;
}

export function weakKeys(map: KeyStatsMap, n = 8, minAttempts = 3): WeakKey[] {
  return Object.entries(map)
    .filter(([, s]) => s.attempts >= minAttempts)
    .map(([key, s]) => {
      const errorRate = s.errors / s.attempts;
      const avgLatency = s.latencyCount ? s.totalLatency / s.latencyCount : 0;
      return { key, attempts: s.attempts, errorRate, avgLatency, score: errorRate * 100 + avgLatency / 20 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}
