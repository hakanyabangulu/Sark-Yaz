import { isTypeableChar } from "@/data/keyboard";
import type { LyricLine } from "@/types";

const META_RE =
  /^\[(?:verse|chorus|bridge|intro|outro|hook|pre-chorus|instrumental|drop|solo|interlude).*\]$/i;

const TR_KEEP: Record<string, string> = {
  ç: "\u0001",
  Ç: "\u0002",
  ğ: "\u0003",
  Ğ: "\u0004",
  ı: "\u0005",
  I: "\u0006",
  İ: "\u0007",
  i: "\u0008",
  ö: "\u000b",
  Ö: "\u000c",
  ş: "\u000e",
  Ş: "\u000f",
  ü: "\u0010",
  Ü: "\u0011",
};

const TR_RESTORE: Record<string, string> = Object.fromEntries(
  Object.entries(TR_KEEP).map(([ch, token]) => [token, ch]),
);

function protectTurkish(text: string): string {
  let out = text;
  for (const [ch, token] of Object.entries(TR_KEEP)) {
    out = out.split(ch).join(token);
  }
  return out;
}

function restoreTurkish(text: string): string {
  let out = text;
  for (const [token, ch] of Object.entries(TR_RESTORE)) {
    out = out.split(token).join(ch);
  }
  return out;
}

export function foldForTyping(raw: string): string {
  let s = raw
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’‛]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/[♪♫▶·•]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!s || META_RE.test(s) || /^[*\-_.]+$/.test(s)) return "";

  s = restoreTurkish(protectTurkish(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, ""));
  s = [...s].filter((ch) => isTypeableChar(ch)).join("").replace(/\s+/g, " ").trim();
  return s;
}

export function prepareLyricLines(lines: LyricLine[]): LyricLine[] {
  return lines
    .map((line) => ({ time: line.time, text: foldForTyping(line.text) }))
    .filter((line) => line.text.length > 0);
}

export function charOffset(lines: LyricLine[], lineIndex: number, cursor: number): number {
  let n = 0;
  for (let i = 0; i < lineIndex; i += 1) n += lines[i]?.text.length ?? 0;
  return n + cursor;
}

export function totalChars(lines: LyricLine[]): number {
  return lines.reduce((sum, line) => sum + line.text.length, 0);
}
