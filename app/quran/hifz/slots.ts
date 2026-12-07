import type { MushafLine, MushafPage } from "../../lib/quran-types";

export type Slot =
  | { kind: "line"; line: MushafLine }
  | { kind: "surah"; chapter: number }
  | { kind: "bismillah"; key: string };

/**
 * Turns the page's lines into display rows. Line numbers with no words are where
 * the printed page has a surah title and Bismillah, so fill them in.
 */
export function buildSlots(page: MushafPage, versesCount: (chapter: number) => number | undefined): Slot[] {
  const byNumber = new Map(page.lines.map((line) => [line.number, line]));
  const slots: Slot[] = [];
  let gap = 0;
  let lastChapter = page.lines[0]?.words[0]?.chapter ?? 1;

  const flushGap = (nextChapter: number | null) => {
    if (gap > 0 && nextChapter && nextChapter <= 114) {
      slots.push({ kind: "surah", chapter: nextChapter });
      if (gap > 1 && nextChapter !== 1 && nextChapter !== 9) slots.push({ kind: "bismillah", key: `b${nextChapter}` });
    }
    gap = 0;
  };

  for (let n = 1; n <= page.linesPerPage; n++) {
    const line = byNumber.get(n);
    if (!line) {
      gap++;
      continue;
    }
    const first = line.words[0];
    const startsSurah = first.verseNumber === 1 && first.chapter !== lastChapter;
    flushGap(startsSurah || n === 1 || slots.length === 0 ? first.chapter : null);
    slots.push({ kind: "line", line });
    lastChapter = line.words[line.words.length - 1].chapter;
  }
  // Empty lines at the bottom hold the title of the surah that starts next page,
  // but only when this page finishes a surah (pages 1–2 are short decorated pages).
  const lastWord = page.lines.at(-1)?.words.at(-1);
  const endsSurah = lastWord && lastWord.verseNumber === versesCount(lastWord.chapter);
  flushGap(gap > 0 && endsSurah && page.page > 2 ? lastChapter + 1 : null);
  return slots;
}
