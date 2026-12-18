import { createLyricSession, onPlayerTime, startSession, typeChar } from "./lyricSession";
import type { LyricLine } from "@/types";

const lines: LyricLine[] = [
  { time: 2, text: "hi" },
  { time: 5, text: "yo" },
];

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

const idle = createLyricSession(lines);
const started = startSession(idle, 1000, 0);
assert(started.session.status === "running", "start running");
assert(started.session.gate === "intro", "intro before first line");
assert(started.action === "play", "start plays");

const unlocked = onPlayerTime(started.session, 2.1, 2000);
assert(unlocked.session.gate === "typing", "typing when line time hits");

const h = typeChar(unlocked.session, "h", "KeyH", 2100);
assert(h.session.cursor === 1, "correct char advances");
const x = typeChar(h.session, "x", "KeyX", 2200);
assert(x.session.cursor === 1, "wrong char does not advance");
assert(x.session.events.at(-1)?.correct === false, "wrong recorded");

const late = onPlayerTime(h.session, 5.05, 4000);
assert(late.session.gate === "waiting-typer", "pauses when behind");
assert(late.action === "seek-pause", "seek-pause action");
assert(late.seekTo === 5, "seek to next line");
assert(late.session.musicPauses === 1, "counts pause");

const i = typeChar(late.session, "i", "KeyI", 4100);
assert(i.session.lineIndex === 1, "finishing late line advances");
assert(i.action === "play", "resume after catch up");

const early = createLyricSession(lines);
const s2 = startSession(early, 0, 2.1).session;
const t1 = typeChar(onPlayerTime(s2, 2.1, 10).session, "h", "KeyH", 20);
const t2 = typeChar(t1.session, "i", "KeyI", 30);
assert(t2.session.gate === "waiting-music", "early finish waits for music");
const next = onPlayerTime(t2.session, 5.05, 40);
assert(next.session.lineIndex === 1, "music unlocks next line");
assert(next.session.gate === "typing", "next line typing");

console.log("lyricSession ok");
