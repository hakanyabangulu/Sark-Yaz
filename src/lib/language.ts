import { CEFR_SONGS } from "@/data/cefr-songs";
import { SONG_LANGUAGE_IDS, type LanguageFilter, type SongLanguage } from "@/types";

export type { LanguageFilter, SongLanguage };

export const SONG_LANGUAGES: ReadonlyArray<{
  id: SongLanguage;
  label: string;
  hl: string;
  gl: string;
}> = [
  { id: "en", label: "İngilizce", hl: "en", gl: "US" },
  { id: "tr", label: "Türkçe", hl: "tr", gl: "TR" },
  { id: "es", label: "İspanyolca", hl: "es", gl: "ES" },
  { id: "fr", label: "Fransızca", hl: "fr", gl: "FR" },
  { id: "de", label: "Almanca", hl: "de", gl: "DE" },
  { id: "it", label: "İtalyanca", hl: "it", gl: "IT" },
  { id: "ko", label: "Korece", hl: "ko", gl: "KR" },
  { id: "ja", label: "Japonca", hl: "ja", gl: "JP" },
  { id: "fa", label: "Farsça", hl: "fa", gl: "US" },
];

export const LANGUAGE_FILTERS: ReadonlyArray<{
  id: LanguageFilter;
  label: string;
  hl: string;
  gl: string;
}> = [{ id: "all", label: "Genel", hl: "en", gl: "US" }, ...SONG_LANGUAGES];

export function parseSongLanguage(value: string | null | undefined): SongLanguage {
  const hit = SONG_LANGUAGE_IDS.find((id) => id === value);
  return hit ?? "en";
}

export function parseLanguageFilter(value: string | null | undefined): LanguageFilter {
  if (value === "all") return "all";
  return parseSongLanguage(value);
}

export function languageMeta(id: SongLanguage) {
  const found = SONG_LANGUAGES.find((item) => item.id === id);
  if (found) return found;
  return { id: "en" as const, label: "İngilizce", hl: "en", gl: "US" };
}

export function filterMeta(id: LanguageFilter) {
  const found = LANGUAGE_FILTERS.find((item) => item.id === id);
  if (found) return found;
  return { id: "all" as const, label: "Genel", hl: "en", gl: "US" };
}

const HANGUL = /[\uAC00-\uD7AF]/;
const KANA = /[\u3040-\u30FF]/;
const CJK = /[\u3400-\u9FFF]/;
const CYRILLIC = /[\u0400-\u04FF]/;
const ARABIC = /[\u0600-\u06FF]/;
const TURKISH_LETTERS = /[çğıöşüÇĞİÖŞÜ]/;
const SPANISH_MARK = /[ñÑ¿¡]/;
const GERMAN_MARK = /[ßäÄ]/;
const FRENCH_MARK = /[àâêëïîôùûœçÀÂÊËÏÎÔÙÛŒÇ]/;

const TURKISH_TITLE_WORDS =
  /\b(sevgilim|sevgili|a[sş]k[ıi]m|g[oö]n[uü]l|y[uü]rek|yaln[iı]z|[oö]zledim|unutma|i[cç]im|a[gğ]la|kalbim|seninle|benimle|hat[iı]rla|t[uü]rkiye|vazge[cç]|yolla|alaturka|kavgam|sevdam|şarkı|sarki|sözleri)\b/i;

const LANG_LABEL =
  /\b(t[uü]rk[cç]e|turkish|espa[nñ]ol|spanish|portugu[eê]s|fran[cç]ais|french|deutsch|german|italiano|italian|korean|hangul|japanese|letra|paroles|liedtext)\b/i;

const EN_FUNC = new Set(
  `
the be to of and a in that have i it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us love baby yeah oh never always
`.match(/[a-z]+/g) ?? [],
);

const EN_TITLE_CUES = new Set<string>([
  ...EN_FUNC,
  "perfect",
  "yellow",
  "imagine",
  "hello",
  "stay",
  "sorry",
  "happy",
  "photograph",
  "shivers",
  "levitating",
  "halo",
  "thunder",
  "believer",
  "radioactive",
  "numb",
  "espresso",
  "vampire",
  "flowers",
  ...CEFR_SONGS.flatMap(([title]) =>
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3),
  ),
]);

const TR_FUNC = new Set(
  `
bir bu ve icin için degil değil gibi cok çok ben sen var yok ama mi mı mu mü ask aşk seni beni bana sana oldu olur diye daha en ki ne ya da ile benim senin onun sonra simdi şimdi nasil nasıl neden cunku çünkü belki artik artık hayir hayır evet
`.match(/[a-zçğıöşü]+/gi)?.map((w) => w.toLocaleLowerCase("tr")) ?? [],
);

const ES_FUNC = new Set(
  "que de la el en y los las un una es por para con no se del al lo como pero mas más esta está amor yo tu tú mi te".split(
    " ",
  ),
);
const FR_FUNC = new Set(
  "je tu le la les et a à de des une est dans pour que qui pas ce ne en il elle nous vous".split(" "),
);
const DE_FUNC = new Set(
  "ich und der die das ein eine ist nicht sie wir du mit auf fur für den dem".split(" "),
);
const IT_FUNC = new Set(
  "che di e la il un una per e è non con mi ti sono della dello gli".split(" "),
);

const ES_TITLE =
  /\b(amor|coraz[oó]n|vida|baila|beso|noche|letra|espa[nñ]ol|despacito|te quiero|mi amor)\b/i;
const FR_TITLE = /\b(amour|vie|plus|dans|pour|paroles|fran[cç]ais|je t['’]aime)\b/i;
const DE_TITLE = /\b(liebe|lied|deutsch|nicht|meine|herz|nacht)\b/i;
const IT_TITLE = /\b(amore|vita|cuore|ciao|italiano|nella|sempre)\b/i;

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}]+/gu) ?? []).map((w) => w.toLocaleLowerCase("tr"));
}

function hits(words: string[], dict: Set<string>): number {
  return words.filter((w) => dict.has(w)).length;
}

export function titleHasEnglishCue(title: string): boolean {
  const words = tokenize(title).filter((w) => w.length >= 2);
  return words.some((w) => EN_TITLE_CUES.has(w) || EN_FUNC.has(w));
}

export function isEnglishCandidate(title: string, artist: string): boolean {
  const blob = `${title} ${artist}`;
  if (HANGUL.test(blob) || KANA.test(blob) || CJK.test(blob) || CYRILLIC.test(blob) || ARABIC.test(blob)) {
    return false;
  }
  if (TURKISH_LETTERS.test(title)) return false;
  if (LANG_LABEL.test(blob) && !/\benglish\b/i.test(blob)) return false;
  if (TURKISH_TITLE_WORDS.test(blob)) return false;
  return true;
}

export function lyricsLookEnglish(text: string, title?: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (HANGUL.test(trimmed) || KANA.test(trimmed) || TURKISH_LETTERS.test(trimmed)) return false;

  const words = tokenize(trimmed).filter((w) => w.length > 1);
  if (words.length < 12) {
    const enHits = hits(words, EN_FUNC);
    return Boolean(title && titleHasEnglishCue(title) && enHits >= 1);
  }
  const enHits = hits(words, EN_FUNC);
  const trHits = hits(words, TR_FUNC);
  if (trHits >= 4 && trHits > enHits) return false;
  if (words.length >= 20 && enHits < 4) return false;
  return enHits >= trHits;
}

function lyricsLookTurkish(text: string): boolean {
  if (HANGUL.test(text) || KANA.test(text)) return false;
  if (TURKISH_LETTERS.test(text)) return true;
  const words = tokenize(text).filter((w) => w.length > 1);
  if (words.length < 12) return TURKISH_LETTERS.test(text);
  return hits(words, TR_FUNC) >= 4 && hits(words, TR_FUNC) > hits(words, EN_FUNC);
}

function lyricsLookWithDict(text: string, dict: Set<string>): boolean {
  if (HANGUL.test(text) || KANA.test(text) || TURKISH_LETTERS.test(text)) return false;
  const words = tokenize(text).filter((w) => w.length > 1);
  if (words.length < 12) return false;
  const own = hits(words, dict);
  const enHits = hits(words, EN_FUNC);
  return own >= 5 && own > enHits;
}

export function trackMatchesLanguage(
  lang: SongLanguage,
  title: string,
  artist: string,
  lyrics: string | null,
): boolean {
  const blob = `${title} ${artist}`;
  const sample = lyrics?.trim() || null;

  if (lang === "en") {
    if (!isEnglishCandidate(title, artist)) return false;
    if (sample) return lyricsLookEnglish(sample, title);
    return titleHasEnglishCue(title);
  }

  if (lang === "ko") return HANGUL.test(sample ?? blob);
  if (lang === "ja") return KANA.test(`${blob} ${sample ?? ""}`);
  if (lang === "fa") return ARABIC.test(`${blob} ${sample ?? ""}`);

  if (lang === "tr") {
    if (HANGUL.test(blob) || KANA.test(blob)) return false;
    if (sample) return lyricsLookTurkish(sample) || TURKISH_LETTERS.test(title);
    return TURKISH_LETTERS.test(title) || TURKISH_TITLE_WORDS.test(blob);
  }

  if (HANGUL.test(blob) || KANA.test(blob) || TURKISH_LETTERS.test(title)) return false;

  if (lang === "es") {
    if (sample) return SPANISH_MARK.test(sample) || lyricsLookWithDict(sample, ES_FUNC);
    return SPANISH_MARK.test(title) || ES_TITLE.test(blob);
  }
  if (lang === "fr") {
    if (sample) return lyricsLookWithDict(sample, FR_FUNC) || FRENCH_MARK.test(sample);
    return FRENCH_MARK.test(title) || FR_TITLE.test(blob);
  }
  if (lang === "de") {
    if (sample) return GERMAN_MARK.test(sample) || lyricsLookWithDict(sample, DE_FUNC);
    return GERMAN_MARK.test(title) || DE_TITLE.test(blob);
  }
  if (lang === "it") {
    if (sample) return lyricsLookWithDict(sample, IT_FUNC);
    return IT_TITLE.test(blob);
  }
  return false;
}
