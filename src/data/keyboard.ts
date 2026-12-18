export type Finger =
  | "L_PINKY"
  | "L_RING"
  | "L_MIDDLE"
  | "L_INDEX"
  | "R_INDEX"
  | "R_MIDDLE"
  | "R_RING"
  | "R_PINKY"
  | "THUMB";

export const FINGER_LABEL: Record<Finger, string> = {
  L_PINKY: "Sol serçe parmak",
  L_RING: "Sol yüzük parmağı",
  L_MIDDLE: "Sol orta parmak",
  L_INDEX: "Sol işaret parmağı",
  R_INDEX: "Sağ işaret parmağı",
  R_MIDDLE: "Sağ orta parmak",
  R_RING: "Sağ yüzük parmağı",
  R_PINKY: "Sağ serçe parmak",
  THUMB: "Başparmak",
};

export interface KeyDef {
  code: string;
  char: string;
  shiftChar?: string;
  row: number;
  finger: Finger;
  width?: number;
  label?: string;
  isHomeBump?: boolean;
  isShift?: boolean;
}

const k = (
  code: string,
  char: string,
  finger: Finger,
  row: number,
  shiftChar?: string,
  extra: Partial<KeyDef> = {},
): KeyDef => ({
  code,
  char,
  finger,
  row,
  shiftChar: shiftChar ?? (/\p{L}/u.test(char) ? char.toLocaleUpperCase("tr") : undefined),
  ...extra,
});

export const KEYS: KeyDef[] = [
  k("Digit1", "1", "L_PINKY", 0, "!"),
  k("Digit2", "2", "L_RING", 0, "'"),
  k("Digit3", "3", "L_MIDDLE", 0, "^"),
  k("Digit4", "4", "L_INDEX", 0, "+"),
  k("Digit5", "5", "L_INDEX", 0, "%"),
  k("Digit6", "6", "R_INDEX", 0, "&"),
  k("Digit7", "7", "R_INDEX", 0, "/"),
  k("Digit8", "8", "R_MIDDLE", 0, "("),
  k("Digit9", "9", "R_RING", 0, ")"),
  k("Digit0", "0", "R_PINKY", 0, "="),
  k("Minus", "*", "R_PINKY", 0, "?"),
  k("Equal", "-", "R_PINKY", 0, "_"),
  k("KeyQ", "q", "L_PINKY", 1),
  k("KeyW", "w", "L_RING", 1),
  k("KeyE", "e", "L_MIDDLE", 1),
  k("KeyR", "r", "L_INDEX", 1),
  k("KeyT", "t", "L_INDEX", 1),
  k("KeyY", "y", "R_INDEX", 1),
  k("KeyU", "u", "R_INDEX", 1),
  k("KeyI", "ı", "R_MIDDLE", 1),
  k("KeyO", "o", "R_RING", 1),
  k("KeyP", "p", "R_PINKY", 1),
  k("BracketLeft", "ğ", "R_PINKY", 1),
  k("BracketRight", "ü", "R_PINKY", 1),
  k("KeyA", "a", "L_PINKY", 2),
  k("KeyS", "s", "L_RING", 2),
  k("KeyD", "d", "L_MIDDLE", 2),
  k("KeyF", "f", "L_INDEX", 2, undefined, { isHomeBump: true }),
  k("KeyG", "g", "L_INDEX", 2),
  k("KeyH", "h", "R_INDEX", 2),
  k("KeyJ", "j", "R_INDEX", 2, undefined, { isHomeBump: true }),
  k("KeyK", "k", "R_MIDDLE", 2),
  k("KeyL", "l", "R_RING", 2),
  k("Semicolon", "ş", "R_PINKY", 2),
  k("Quote", "i", "R_PINKY", 2),
  k("Backslash", ",", "R_PINKY", 2, ";"),
  k("ShiftLeft", "", "L_PINKY", 3, undefined, { width: 2.6, label: "Shift", isShift: true }),
  k("KeyZ", "z", "L_PINKY", 3),
  k("KeyX", "x", "L_RING", 3),
  k("KeyC", "c", "L_MIDDLE", 3),
  k("KeyV", "v", "L_INDEX", 3),
  k("KeyB", "b", "L_INDEX", 3),
  k("KeyN", "n", "R_INDEX", 3),
  k("KeyM", "m", "R_INDEX", 3),
  k("Comma", "ö", "R_MIDDLE", 3),
  k("Period", "ç", "R_RING", 3),
  k("Slash", ".", "R_PINKY", 3, ":"),
  k("ShiftRight", "", "R_PINKY", 3, undefined, { width: 2.6, label: "Shift", isShift: true }),
  k("Space", " ", "THUMB", 4, undefined, { width: 14, label: "boşluk" }),
];

const CHAR_MAP = new Map<string, { key: KeyDef; shift: boolean }>();
for (const key of KEYS) if (key.char) CHAR_MAP.set(key.char, { key, shift: false });
for (const key of KEYS) if (key.shiftChar) CHAR_MAP.set(key.shiftChar, { key, shift: true });

export const findKeyForChar = (ch: string) => CHAR_MAP.get(ch) ?? null;

export function oppositeShift(finger: Finger): Finger {
  return finger.startsWith("L_") ? "R_PINKY" : "L_PINKY";
}

export function guideFor(ch: string) {
  const found = findKeyForChar(ch);
  if (!found) return null;
  return { ...found, shiftFinger: oppositeShift(found.key.finger) };
}

export function isTypeableChar(ch: string): boolean {
  return ch === " " || CHAR_MAP.has(ch);
}
