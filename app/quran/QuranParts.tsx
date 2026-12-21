"use client";

import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import SettingsFab from "../components/SettingsFab";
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

/** Surah name in Arabic and the Bismillah (names and counts are in the header band). */
export function SurahTitle({ script = "indopak" }: { script?: QuranScript }) {
  const { chapter } = useQuran();
  if (!chapter) return null;
  return (
    <div className={`quranSurahTitle ${scriptClass(script)}`}>
      <strong className="quranArabic">{chapter.nameArabic}</strong>
      {chapter.bismillahPre && <div className="quranArabic quranBismillah">{bismillahFor(script)}</div>}
    </div>
  );
}

/**
 * The blue band at the top of a Quran view: where you are, a progress bar and
 * the main navigation — the same look as the Prayers page header.
 */
export function QuranHero({ eyebrow, title, meta, progress, actions }: {
  eyebrow: string;
  title: ReactNode;
  meta?: ReactNode;
  /** 0–1 */
  progress?: number;
  actions?: ReactNode;
}) {
  return (
    <div className="quranHero">
      <div className="quranHeroText">
        <small>{eyebrow}</small>
        <h2>{title}</h2>
        {meta && <div className="quranHeroMeta">{meta}</div>}
        {progress !== undefined && (
          <div className="quranHeroBar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <span style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }} />
          </div>
        )}
      </div>
      {actions && <div className="quranHeroActions">{actions}</div>}
    </div>
  );
}

/** A quick on/off chip under the header (the same setting is also in ⚙). */
export function QuickToggle({ on, onChange, children }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" className={on ? "quranChip on" : "quranChip"} aria-pressed={on} onClick={() => onChange(!on)}>
      <span className="quranChipDot" aria-hidden="true" />{children}
    </button>
  );
}

/** ‹ surah › in the header band. */
export function HeroSurahNav() {
  const { chapters, settings, update } = useQuran();
  return (
    <div className="heroNav">
      <button type="button" onClick={() => update({ surah: settings.surah - 1 })} disabled={settings.surah <= 1} aria-label="Previous surah" title="আগের সূরা">‹</button>
      <select value={settings.surah} onChange={(e) => update({ surah: Number(e.target.value) })} aria-label="Surah">
        {chapters.length === 0 && <option value={settings.surah}>Loading…</option>}
        {chapters.map((item) => <option key={item.id} value={item.id}>{item.id}. {item.nameSimple}</option>)}
      </select>
      <button type="button" onClick={() => update({ surah: settings.surah + 1 })} disabled={settings.surah >= 114} aria-label="Next surah" title="পরের সূরা">›</button>
    </div>
  );
}

/** Loading state, "more ayahs", "next surah" and error retry. */
export function VersesFooter() {
  const { chapter, settings, update, verses, nextPage, loading, error, loadVerses } = useQuran();
  // The next 20 ayahs load on their own as the end comes into view (a screen early);
  // the button stays as a fallback, and an error waits for Retry.
  const footerRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ nextPage, loading, error, loadVerses });
  latest.current = { nextPage, loading, error, loadVerses };
  useEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => {
      const { nextPage: page, loading: busy, error: failed, loadVerses: load } = latest.current;
      if (entry.isIntersecting && page && !busy && !failed) load(page);
    }, { rootMargin: "0px 0px 1200px 0px" });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);
  // A short surah page may still leave the footer in view after loading: check again.
  useEffect(() => {
    const footer = footerRef.current;
    if (!footer || loading || error || !nextPage) return;
    if (footer.getBoundingClientRect().top < window.innerHeight + 1200) loadVerses(nextPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, nextPage]);
  return (
    <div className="quranFooter" ref={footerRef}>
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

/** One floating ⚙ button that opens all reading settings in a popup. */
export function QuranSettings({ children }: { children: ReactNode }) {
  return <SettingsFab title="সেটিংস">{children}</SettingsFab>;
}

/**
 * Horizontal swipe on touch screens. The element follows the finger a little,
 * then `onNext` / `onPrev` fire. Arabic books turn right-to-left, so swiping
 * right (finger moves left → right) goes forward. Vertical scrolling and
 * pinch-zoom are left alone.
 */
export function useSwipe(
  ref: RefObject<HTMLElement | null>,
  onNext: () => void,
  onPrev: () => void,
  options: {
    /** The element that follows the finger (default: the swiped element itself). */
    target?: () => HTMLElement | null;
    /** How far it follows: 1 = with the finger. */
    follow?: number;
    /** While dragging sideways: "next" / "prev", and null when the drag ends. */
    onDrag?: (direction: "next" | "prev" | null) => void;
  } = {}
) {
  const handlers = useRef({ onNext, onPrev, options });
  handlers.current = { onNext, onPrev, options };

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let start: { x: number; y: number } | null = null;
    let horizontal: boolean | null = null;

    const moving = () => handlers.current.options.target?.() ?? element;
    const reset = () => {
      const target = moving();
      target.style.transition = "transform .2s ease";
      target.style.transform = "";
      start = null;
      horizontal = null;
      handlers.current.options.onDrag?.(null);
    };
    const onStart = (event: TouchEvent) => {
      const target = event.target as HTMLElement;
      if (event.touches.length !== 1 || target.closest("input, select, textarea, button")) return;
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      horizontal = null;
      moving().style.transition = "";
    };
    const onMove = (event: TouchEvent) => {
      if (!start) return;
      if (event.touches.length !== 1) return reset();
      const dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      if (horizontal === null && Math.hypot(dx, dy) > 10) horizontal = Math.abs(dx) > Math.abs(dy) * 1.5;
      if (horizontal) {
        moving().style.transform = `translateX(${dx * (handlers.current.options.follow ?? 0.35)}px)`;
        handlers.current.options.onDrag?.(dx > 0 ? "next" : "prev");
      }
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
