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
  7: { name: "Indo-Pak 16 lines", lines: 16, useLayoutText: true },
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

/** Page number of an ayah (e.g. "2:142") in the given layout. */
export async function locateVerse(mushaf: MushafId, verseKey: string) {
  const { data, layout } = await layoutGet<{ verse: { page_number: number } }>(
    `/verses/by_key/${verseKey}?mushaf=${mushaf}&fields=page_number`
  );
  return { page: data.verse.page_number, layout: mushaf === 1 ? "madani" : layout };
}
