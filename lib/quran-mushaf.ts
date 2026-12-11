/**
 * Page-by-page Indo-Pak mushaf data from the Quran Foundation Content API.
 * The `mushaf` parameter picks the printed layout; with it, every word carries
 * that layout's page and line number, and `text` holds the layout's Indo-Pak text.
 * Read live (cached), not stored: the database has no page/line layout.
 */
import { hasQuranCredentials, QURAN_ENV, quranFetch } from "./quran";
import type { MushafLine, MushafPage } from "@/app/lib/quran-types";

const PUBLIC_FALLBACK = "https://api.quran.com/api/v4";
const CACHE = { next: { revalidate: 60 * 60 * 24 } };

/**
 * Printed layouts supported by the Content API `mushaf` parameter. All are shown
 * in Indo-Pak script. Layout 1 is the Saudi (Madinah) 15-line, 604-page print,
 * where every page ends on an ayah and each juz is 20 pages; its own `text` is a
 * glyph code for page fonts, so its Indo-Pak text comes from `text_indopak`.
 */
export const MUSHAFS = {
  1: { name: "Saudi print, 15 lines", lines: 15, useLayoutText: false },
  6: { name: "Indo-Pak 15 lines", lines: 15, useLayoutText: true },
} as const;
export type MushafId = keyof typeof MUSHAFS;
export const isMushafId = (value: number): value is MushafId => value in MUSHAFS;

type ApiWord = {
  id: number;
  char_type_name: string;
  line_number: number;
  text?: string;
  text_indopak?: string;
  text_qpc_hafs?: string;
};
type ApiVerse = { verse_key: string; verse_number: number; juz_number: number; words: ApiWord[] };

/**
 * GET from the Content API with the layout applied. Pre-production only has
 * surahs 1–2; beyond that, fall back to the public API, which ignores `mushaf`
 * and uses the standard Madani pages. Returns which layout was actually used.
 */
async function layoutGet<T>(path: string): Promise<{ data: T; layout: "indopak" | "madani" }> {
  if (hasQuranCredentials()) {
    const response = await quranFetch(path, CACHE);
    if (response.ok) return { data: await response.json(), layout: "indopak" };
    if (!(QURAN_ENV === "prelive" && response.status === 404)) throw new Error(`Quran API error (${response.status})`);
  }
  const response = await fetch(`${PUBLIC_FALLBACK}${path}`, CACHE);
  if (!response.ok) throw new Error(`Quran API error (${response.status})`);
  return { data: await response.json(), layout: "madani" };
}

export async function getMushafPage(mushaf: MushafId, page: number): Promise<MushafPage | null> {
  const { data, layout: source } = await layoutGet<{ verses?: ApiVerse[] }>(
    `/verses/by_page/${page}?mushaf=${mushaf}&words=true&word_fields=text_indopak,text_qpc_hafs,line_number&per_page=50`
  );
  const verses = data.verses ?? [];
  if (!verses.length) return null;
  // Saudi print is the Madani layout, which is also what the public fallback serves.
  const layout = mushaf === 1 ? "madani" : source;
  const useLayoutText = source === "indopak" && MUSHAFS[mushaf].useLayoutText;

  const lines = new Map<number, MushafLine>();
  for (const verse of verses) {
    const chapter = Number(verse.verse_key.split(":")[0]);
    for (const word of verse.words) {
      const line = lines.get(word.line_number) ?? { number: word.line_number, words: [] };
      line.words.push({
        id: word.id,
        type: word.char_type_name,
        // Indo-Pak layouts carry their own text in `text`; otherwise `text` is a
        // glyph code, so use text_indopak.
        text: (useLayoutText ? word.text : word.text_indopak) ?? word.text ?? "",
        uthmani: word.text_qpc_hafs ?? "",
        verseKey: verse.verse_key,
        verseNumber: verse.verse_number,
        chapter,
      });
      lines.set(word.line_number, line);
    }
  }

  return {
    page,
    mushaf,
    layout,
    linesPerPage: source === "indopak" ? MUSHAFS[mushaf].lines : 15,
    juz: verses[0].juz_number,
    lines: [...lines.values()].sort((a, b) => a.number - b.number),
  };
}

/** "2:142" → 2142-ish number that sorts ayahs in Quran order. */
const ayahOrder = (verseKey: string) => {
  const [chapter, verse] = verseKey.split(":").map(Number);
  return chapter * 1000 + verse;
};

/**
 * Where an ayah sits relative to a page of the layout: 0 = on it, -1 = on an
 * earlier page, 1 = on a later page. null when the page can't be read in this
 * layout (past the last page, or only the Madani fallback is available).
 */
async function compareToPage(mushaf: MushafId, page: number, target: number): Promise<-1 | 0 | 1 | null> {
  try {
    const { data, layout } = await layoutGet<{ verses?: { verse_key: string }[] }>(
      `/verses/by_page/${page}?mushaf=${mushaf}&per_page=50`
    );
    const verses = data.verses ?? [];
    if (layout !== "indopak") return null;
    if (!verses.length) return -1; // past the last page
    if (target < ayahOrder(verses[0].verse_key)) return -1;
    if (target > ayahOrder(verses[verses.length - 1].verse_key)) return 1;
    return 0;
  } catch {
    return -1; // the API rejects pages past the end of the layout
  }
}

/**
 * Page number of an ayah (e.g. "2:142") in the given layout.
 *
 * The API's by_key / by_chapter page numbers are always the Saudi (Madani)
 * pages, even with `mushaf` set; only by_page follows the chosen layout. So for
 * the Indo-Pak layouts, check that guess against by_page and, if it is wrong
 * (the Indo-Pak 15-line print has 610 pages), binary-search the layout's pages.
 */
export async function locateVerse(mushaf: MushafId, verseKey: string) {
  const { data, layout } = await layoutGet<{ verse: { page_number: number } }>(
    `/verses/by_key/${verseKey}?mushaf=${mushaf}&fields=page_number`
  );
  const guess = data.verse.page_number;
  if (mushaf === 1 || layout !== "indopak") return { page: guess, layout: mushaf === 1 ? "madani" : layout };

  const target = ayahOrder(verseKey);
  const atGuess = await compareToPage(mushaf, guess, target);
  if (atGuess === 0 || atGuess === null) return { page: guess, layout };

  let low = atGuess < 0 ? 1 : guess + 1;
  let high = atGuess < 0 ? guess - 1 : 700;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const where = await compareToPage(mushaf, middle, target);
    if (where === 0) return { page: middle, layout };
    if (where === null) break;
    if (where < 0) high = middle - 1;
    else low = middle + 1;
  }
  return { page: guess, layout };
}
