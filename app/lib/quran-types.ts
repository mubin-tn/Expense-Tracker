export type QuranChapter = {
  id: number;
  nameSimple: string;
  nameArabic: string;
  nameBangla: string;
  versesCount: number;
  revelationPlace: string;
  bismillahPre: boolean;
};

export type QuranWord = {
  id: number;
  /** "word" for a real word, "end" for the ayah-number marker */
  type: string;
  /** Indo-Pak Nastaleeq text */
  arabic: string;
  /** Uthmani (QPC Hafs) text; empty if unavailable */
  uthmani: string;
  bangla: string;
  transliteration: string;
};

export type QuranVerse = {
  key: string;
  number: number;
  arabic: string;
  uthmani: string;
  /** Plain Uthmani (Hafs) text, which the Bangla pronunciation is worked out from. */
  plain?: string;
  translation: string;
  words: QuranWord[];
};

export type QuranVersePage = {
  verses: QuranVerse[];
  nextPage: number | null;
  totalVerses: number;
};

export type QuranTranslationOption = { id: number; name: string; source: string };

export type QuranIndex = {
  /** "database" once Content Sync has run, otherwise "api" */
  source: "database" | "api";
  translations: QuranTranslationOption[];
  chapters: QuranChapter[];
};

export type MushafWord = {
  id: number;
  /** "word", or "end" for the ayah-end marker (its text holds any waqf signs) */
  type: string;
  /** Indo-Pak text (in the chosen layout's form) */
  text: string;
  /** Uthmani (QPC Hafs) text */
  uthmani: string;
  verseKey: string;
  verseNumber: number;
  chapter: number;
};

/** Arabic script shown: Indo-Pak Nastaleeq or Uthmani (as in the Saudi print). */
export type QuranScript = "indopak" | "uthmani";

export type MushafLine = { number: number; words: MushafWord[] };

export type MushafPage = {
  page: number;
  mushaf: number;
  /** "madani" when the Indo-Pak layout was not available and standard pages were used */
  layout: "indopak" | "madani";
  linesPerPage: number;
  juz: number;
  lines: MushafLine[];
};
