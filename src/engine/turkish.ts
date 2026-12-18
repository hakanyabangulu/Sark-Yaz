export const trUpper = (s: string) => s.toLocaleUpperCase("tr-TR");
export const trLower = (s: string) => s.toLocaleLowerCase("tr-TR");

export function glyphName(k: string) {
  if (k === " ") return "boşluk";
  return trUpper(k);
}
