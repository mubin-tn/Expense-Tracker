"use client";

import { useQuran } from "./QuranProvider";

export const BISMILLAH = "بِسۡمِ اللّٰهِ الرَّحۡمٰنِ الرَّحِیۡمِ";
export const arabicNumber = (value: number) => value.toLocaleString("ar-EG");
export const banglaNumber = (value: number) => value.toLocaleString("bn-BD");

/** ‹ Surah dropdown › */
export function SurahPicker() {
  const { chapters, settings, update } = useQuran();
  return (
    <div className="quranSurahNav">
      <button type="button" onClick={() => update({ surah: settings.surah - 1 })} disabled={settings.surah <= 1} aria-label="Previous surah" title="Previous surah">‹</button>
      <label>
        Surah
        <select value={settings.surah} onChange={(e) => update({ surah: Number(e.target.value) })}>
          {chapters.length === 0 && <option value={settings.surah}>Loading…</option>}
          {chapters.map((item) => (
            <option key={item.id} value={item.id}>
              {item.id}. {item.nameSimple} · {item.nameBangla}
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={() => update({ surah: settings.surah + 1 })} disabled={settings.surah >= 114} aria-label="Next surah" title="Next surah">›</button>
    </div>
  );
}

/** Surah name, Makki/Madani, ayah count and Bismillah. */
export function SurahTitle() {
  const { chapter } = useQuran();
  if (!chapter) return null;
  return (
    <div className="quranSurahTitle">
      <strong className="quranArabic">{chapter.nameArabic}</strong>
      <span>{chapter.nameSimple} · {chapter.nameBangla}</span>
      <small>
        {chapter.revelationPlace && `${chapter.revelationPlace === "makkah" ? "মাক্কী" : "মাদানী"} · `}
        {banglaNumber(chapter.versesCount)} আয়াত
      </small>
      {chapter.bismillahPre && <div className="quranArabic quranBismillah">{BISMILLAH}</div>}
    </div>
  );
}

/** Loading state, "more ayahs", "next surah" and error retry. */
export function VersesFooter() {
  const { chapter, settings, update, verses, nextPage, loading, error, loadVerses } = useQuran();
  return (
    <div className="quranFooter">
      {error && <p className="quranError">{error} <button type="button" className="secondaryButton" onClick={() => loadVerses(nextPage ?? 1)}>Retry</button></p>}
      {loading && <p>লোড হচ্ছে…</p>}
      {!loading && !error && nextPage && (
        <button type="button" className="secondaryButton" onClick={() => loadVerses(nextPage)}>
          আরও আয়াত দেখুন ({banglaNumber(verses.length)} / {banglaNumber(chapter?.versesCount ?? 0)})
        </button>
      )}
      {!loading && !error && !nextPage && verses.length > 0 && settings.surah < 114 && (
        <button type="button" className="secondaryButton" onClick={() => update({ surah: settings.surah + 1 })}>
          পরবর্তী সূরা ›
        </button>
      )}
    </div>
  );
}

/** Attribution required by the Quran Foundation terms. */
export function QuranCredit({ showTranslation = false }: { showTranslation?: boolean }) {
  const { translation } = useQuran();
  return (
    <p className="quranCredit">
      Quran data provided by <a href="https://quran.foundation/" target="_blank" rel="noreferrer">Quran Foundation</a>
      {showTranslation && translation?.source && <> · Bangla translation: {translation.source}</>}
      {showTranslation && <> · Word-by-word: Quran Foundation</>}
    </p>
  );
}
