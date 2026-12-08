/** Reads Quran content from the database (filled by lib/quran-sync.ts). */
import { prisma } from "./prisma";
import { BENGALI_TRANSLATIONS, stripHtml, SYNC_RESOURCES } from "./quran";
import type { QuranChapter, QuranVersePage } from "@/app/lib/quran-types";

export const VERSES_PER_PAGE = 20;

/** True once a sync has stored the Quran text. */
export async function hasSyncedQuran() {
  return (await prisma.quranChapter.count()) > 0;
}

/** Translations that actually have rows in the database. */
export async function syncedTranslations() {
  const rows = await prisma.quranTranslation.groupBy({ by: ["resourceId"] });
  const ids = new Set(rows.map((row) => row.resourceId));
  return BENGALI_TRANSLATIONS.filter((t) => ids.has(t.id));
}

export async function chaptersFromDb(): Promise<QuranChapter[]> {
  const rows = await prisma.quranChapter.findMany({ orderBy: { id: "asc" } });
  return rows.map((row) => ({
    id: row.id,
    nameSimple: row.nameSimple,
    nameArabic: row.nameArabic,
    nameBangla: "",
    versesCount: row.versesCount,
    revelationPlace: "",
    // Every surah starts with Bismillah except Al-Fatihah (it is ayah 1) and At-Tawbah.
    bismillahPre: row.id !== 1 && row.id !== 9,
  }));
}

export async function versesFromDb(chapter: number, page: number, translationId: number): Promise<QuranVersePage> {
  const first = (page - 1) * VERSES_PER_PAGE + 1;
  const [chapterRow, verses] = await Promise.all([
    prisma.quranChapter.findUnique({ where: { id: chapter } }),
    prisma.quranVerse.findMany({
      where: { chapterId: chapter, verseNumber: { gte: first, lt: first + VERSES_PER_PAGE } },
      orderBy: { verseNumber: "asc" },
    }),
  ]);

  const [words, translations] = await Promise.all([
    prisma.quranWord.findMany({
      where: { verseId: { in: verses.map((v) => v.id) } },
      orderBy: [{ verseId: "asc" }, { position: "asc" }],
    }),
    prisma.quranTranslation.findMany({
      where: { resourceId: translationId, verseKey: { in: verses.map((v) => v.verseKey) } },
    }),
  ]);

  const wordTexts = await prisma.quranWordText.findMany({
    where: {
      wordId: { in: words.map((w) => w.id) },
      OR: [
        { resourceGroup: "word_by_word_translations", resourceId: SYNC_RESOURCES.bengaliWordByWord },
        { resourceGroup: "word_by_word_transliterations", resourceId: SYNC_RESOURCES.englishTransliteration },
      ],
    },
    orderBy: { id: "asc" },
  });

  const bangla = new Map<number, string>();
  const transliteration = new Map<number, string>();
  for (const row of wordTexts) {
    const target = row.resourceGroup === "word_by_word_translations" ? bangla : transliteration;
    if (!target.has(row.wordId)) target.set(row.wordId, row.text);
  }
  const translationByKey = new Map(translations.map((t) => [t.verseKey, t.text]));

  const total = chapterRow?.versesCount ?? 0;
  return {
    verses: verses.map((verse) => {
      const verseWords = words.filter((w) => w.verseId === verse.id);
      const arabicOf = (w: (typeof words)[number]) => w.textIndopakNastaleeq ?? w.textIndopak ?? "";
      return {
        key: verse.verseKey,
        number: verse.verseNumber,
        arabic: verseWords.filter((w) => w.charTypeName !== "end").map(arabicOf).join(" "),
        uthmani: "",
        translation: stripHtml(translationByKey.get(verse.verseKey) ?? ""),
        words: verseWords.map((w) => ({
          id: w.id,
          type: w.charTypeName,
          arabic: arabicOf(w),
          uthmani: "",
          bangla: bangla.get(w.id) ?? "",
          transliteration: transliteration.get(w.id) ?? "",
        })),
      };
    }),
    nextPage: first + VERSES_PER_PAGE <= total ? page + 1 : null,
    totalVerses: total,
  };
}

/**
 * Synced tafsir for one ayah, or null when this tafsir has no stored row for it
 * (not synced in this environment, or a gap): the caller then reads the live API.
 */
export async function tafsirFromDb(tafsirId: number, chapter: number, verse: number) {
  const row = await prisma.quranTafsirEntry.findFirst({
    where: {
      resourceId: tafsirId,
      chapterId: chapter,
      fromVerse: { lte: verse },
      toVerse: { gte: verse },
      text: { not: "" },
    },
    orderBy: { id: "asc" },
  });
  if (!row) return null;
  const verses = Array.from({ length: row.toVerse - row.fromVerse + 1 }, (_, i) => `${chapter}:${row.fromVerse + i}`);
  return { verses, text: row.text };
}
