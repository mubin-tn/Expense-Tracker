"use client";

import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import type { QuranScript } from "../lib/quran-types";
import { useQuran } from "./QuranProvider";

export const BISMILLAH = "بِسۡمِ اللّٰهِ الرَّحۡمٰنِ الرَّحِیۡمِ";
const BISMILLAH_UTHMANI = "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ";

export const bismillahFor = (script: QuranScript) => (script === "uthmani" ? BISMILLAH_UTHMANI : BISMILLAH);
/** CSS class that switches .quranArabic text to the Uthmani font. */
export const scriptClass = (script: QuranScript) => (script === "uthmani" ? "scriptUthmani" : "scriptIndopak");
/** Text in the chosen script, falling back to Indo-Pak if Uthmani is missing. */
export const textFor = (script: QuranScript, indopak: string, uthmani: string) =>
  (script === "uthmani" && uthmani) || indopak;

/** লিপি: Indo-Pak Nastaleeq or Uthmani (Saudi print). */
export function ScriptPicker({ value, onChange }: { value: QuranScript; onChange: (script: QuranScript) => void }) {
  return (
    <label>
      লিপি
      <select value={value} onChange={(e) => onChange(e.target.value as QuranScript)}>
        <option value="indopak">ইন্দো-পাক (নাস্তালিক)</option>
        <option value="uthmani">আরবি (উসমানী)</option>
      </select>
    </label>
  );
}
export const arabicNumber = (value: number) => value.toLocaleString("ar-EG");
export const banglaNumber = (value: number) => value.toLocaleString("bn-BD");

/** Arabic text size: ফন্ট A− A+ (steps of 2px). */
export function FontSizeControl({ value, onChange, min = 20, max = 48 }: {
  value: number;
  onChange: (size: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="hifzFontControls" role="group" aria-label="Arabic font size">
      <span>ফন্ট</span>
      <button type="button" onClick={() => onChange(Math.max(min, value - 2))} disabled={value <= min} aria-label="Smaller Arabic text">A−</button>
      <button type="button" onClick={() => onChange(Math.min(max, value + 2))} disabled={value >= max} aria-label="Larger Arabic text">A+</button>
    </div>
  );
}

/** গাঢ় অক্ষর: toggles bold Arabic text (adds the .quranBold class). */
export function BoldToggle({ value, onChange }: { value: boolean; onChange: (bold: boolean) => void }) {
  return (
    <div className="hifzFontControls" role="group" aria-label="Bold Arabic text">
      <span>গাঢ় অক্ষর</span>
      <button type="button" className={value ? "boldToggle active" : "boldToggle"} onClick={() => onChange(!value)} aria-pressed={value} title={value ? "Unbold" : "Bold"}>
        B {value ? "চালু" : "বন্ধ"}
      </button>
    </div>
  );
}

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
export function SurahTitle({ script = "indopak" }: { script?: QuranScript }) {
  const { chapter } = useQuran();
  if (!chapter) return null;
  return (
    <div className={`quranSurahTitle ${scriptClass(script)}`}>
      <strong className="quranArabic">{chapter.nameArabic}</strong>
      <span>{chapter.nameSimple} · {chapter.nameBangla}</span>
      <small>
        {chapter.revelationPlace && `${chapter.revelationPlace === "makkah" ? "মাক্কী" : "মাদানী"} · `}
        {banglaNumber(chapter.versesCount)} আয়াত
      </small>
      {chapter.bismillahPre && <div className="quranArabic quranBismillah">{bismillahFor(script)}</div>}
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

/**
 * One floating ⚙ button that opens all reading settings in a popup.
 * Closes on the backdrop, the ✕ button or Escape.
 */
export function QuranSettings({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {open && <div className="quranSettingsBackdrop" onClick={() => setOpen(false)} />}
      {open && (
        <div className="quranSettingsPanel" role="dialog" aria-label="সেটিংস">
          <div className="quranSettingsTitle">
            <strong>সেটিংস</strong>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close settings">✕</button>
          </div>
          {children}
        </div>
      )}
      <button
        type="button"
        className={open ? "quranSettingsFab open" : "quranSettingsFab"}
        onClick={() => setOpen((value) => !value)}
        aria-label="সেটিংস"
        aria-expanded={open}
        title="সেটিংস"
      >
        {open ? "✕" : "⚙"}
      </button>
    </>
  );
}

/**
 * Horizontal swipe on touch screens. The element follows the finger a little,
 * then `onNext` / `onPrev` fire. Arabic books turn right-to-left, so swiping
 * right (finger moves left → right) goes forward. Vertical scrolling and
 * pinch-zoom are left alone.
 */
export function useSwipe(ref: RefObject<HTMLElement | null>, onNext: () => void, onPrev: () => void) {
  const handlers = useRef({ onNext, onPrev });
  handlers.current = { onNext, onPrev };

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let start: { x: number; y: number } | null = null;
    let horizontal: boolean | null = null;

    const reset = () => {
      element.style.transition = "transform .2s ease";
      element.style.transform = "";
      start = null;
      horizontal = null;
    };
    const onStart = (event: TouchEvent) => {
      const target = event.target as HTMLElement;
      if (event.touches.length !== 1 || target.closest("input, select, textarea, button")) return;
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      horizontal = null;
      element.style.transition = "";
    };
    const onMove = (event: TouchEvent) => {
      if (!start) return;
      if (event.touches.length !== 1) return reset();
      const dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      if (horizontal === null && Math.hypot(dx, dy) > 10) horizontal = Math.abs(dx) > Math.abs(dy) * 1.5;
      if (horizontal) element.style.transform = `translateX(${dx * 0.35}px)`;
    };
    const onEnd = (event: TouchEvent) => {
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.x;
      const wasHorizontal = horizontal;
      reset();
      if (!wasHorizontal || Math.abs(dx) < 70) return;
      if (dx > 0) handlers.current.onNext();
      else handlers.current.onPrev();
    };

    element.addEventListener("touchstart", onStart, { passive: true });
    element.addEventListener("touchmove", onMove, { passive: true });
    element.addEventListener("touchend", onEnd);
    element.addEventListener("touchcancel", reset);
    return () => {
      element.removeEventListener("touchstart", onStart);
      element.removeEventListener("touchmove", onMove);
      element.removeEventListener("touchend", onEnd);
      element.removeEventListener("touchcancel", reset);
    };
  }, [ref]);
}
