import { findKeyForChar } from "@/data/keyboard";
import { trLower } from "./turkish";

const HINTS: Record<string, string> = {
  ı: "Noktasız ı. Üst sırada, I harfinin olduğu tuş.",
  i: "Noktalı i. Ev sırasında, sağ serçe parmakta.",
  I: "Noktasız büyük I. Üst sıradaki ı tuşu ve Shift.",
  İ: "Noktalı büyük İ. Ev sırasındaki i tuşu ve Shift.",
  ğ: "Yumuşak g. Üst sıranın sağında.",
  ü: "Ü, ğ tuşunun hemen sağında.",
  ş: "Ş, ev sırasında sağ serçe parmakta.",
  ö: "Ö, alt sırada sağ orta parmakta.",
  ç: "Ç, alt sırada sağ yüzük parmağında.",
  ".": "Nokta",
  ",": "Virgül",
  "!": "Ünlem",
  "?": "Soru işareti",
  ":": "İki nokta",
  ";": "Noktalı virgül",
  "'": "Kesme işareti",
  "^": "Şapka. Bazı Mac düzenlerinde birleşik tuştur; ardından boşluk bas.",
};

export const coachHint = (ch: string) => HINTS[ch] ?? null;

export function isLayoutMismatch(expected: string, typed: string, code: string, caps: boolean): boolean {
  if (!expected || caps) return false;
  if (trLower(typed) === trLower(expected)) return false;
  const found = findKeyForChar(expected);
  if (!found || found.shift) return false;
  return code === found.key.code && typed !== expected;
}
