"use client";

import { useEffect, useRef, useState } from "react";
import { BENGALI_TAFSIRS } from "../../lib/quran-tafsirs";
import TafsirPanel from "../TafsirPanel";
import { useQuran } from "../QuranProvider";
import { arabicNumber, banglaNumber, BoldToggle, FontSizeControl, HeroSurahNav, QuickToggle, QuranCredit, QuranHero, QuranSettings, ScriptPicker, scriptClass, SurahPicker, SurahTitle, textFor, useSwipe, VersesFooter } from "../QuranParts";

export default function WordByWordPage() {
  const { chapter, translations, settings, update, verses } = useQuran();
  const [tafsirKey, setTafsirKey] = useState<string | null>(null);
  // Touch screens have no hover: tapping an ayah reveals its tafsir bar.
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  // While scrolling, the ayah crossing a reading line is selected.
  useEffect(() => {
    let frame = 0;
    const select = () => {
      frame = 0;
      const rows = versesRef.current?.querySelectorAll<HTMLElement>(".quranVerse");
      if (!rows?.length) return;
      // Near the bottom the last ayahs can't scroll up to the line, so the line
      // slides down to meet them: 35% of the screen normally, 95% at the very end.
      const height = window.innerHeight;
      const remaining = document.documentElement.scrollHeight - (window.scrollY + height);
      const slideZone = height * 0.6;
      const progress = remaining < slideZone ? 1 - Math.max(remaining, 0) / slideZone : 0;
      const line = height * (0.35 + 0.6 * progress);
      let best: HTMLElement | null = null;
      let bestDistance = Infinity;
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        const distance = rect.top > line ? rect.top - line : rect.bottom < line ? line - rect.bottom : 0;
        if (distance < bestDistance) { best = row; bestDistance = distance; }
        if (distance === 0) break;
      }
      if (best?.dataset.key) setRevealedKey(best.dataset.key);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(select); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [verses]);
  // A new surah starts at its first ayah.
  useEffect(() => setRevealedKey(null), [settings.surah]);

  // The ayah being read (the one at the reading line), for the header's progress.
  const readingAyah = Number(revealedKey?.split(":")[1] ?? (verses.length ? 1 : 0));

  // Swipe sideways to change surah.
  const versesRef = useRef<HTMLDivElement>(null);
  useSwipe(
    versesRef,
    () => settings.surah < 114 && update({ surah: settings.surah + 1 }),
    () => settings.surah > 1 && update({ surah: settings.surah - 1 })
  );

  return (
    <section className="panel quranPanel">
      <QuranHero
        eyebrow="শব্দে শব্দে কুরআন"
        title={chapter ? <>{chapter.nameSimple} <span className="quranHeroSub">· {chapter.nameBangla}</span></> : "…"}
        meta={chapter && (
          <>
            <span>সূরা {banglaNumber(chapter.id)}</span>
            {chapter.revelationPlace && <span>{chapter.revelationPlace === "makkah" ? "মাক্কী" : "মাদানী"}</span>}
            <span>{banglaNumber(chapter.versesCount)} আয়াত</span>
            {readingAyah > 0 && <span className="quranHeroNow">আয়াত {banglaNumber(readingAyah)} পড়ছেন</span>}
          </>
        )}
        progress={chapter ? readingAyah / chapter.versesCount : undefined}
        actions={<HeroSurahNav />}
      />

      <div className="quranQuickBar">
        <QuickToggle on={settings.showWords} onChange={(on) => update({ showWords: on })}>শব্দার্থ</QuickToggle>
        <QuickToggle on={settings.showTransliteration} onChange={(on) => update({ showTransliteration: on })}>উচ্চারণ</QuickToggle>
        <QuickToggle on={settings.showTranslation} onChange={(on) => update({ showTranslation: on })}>অনুবাদ</QuickToggle>
        <span className="quranQuickSpacer" />
        <FontSizeControl value={settings.wordFontSize} onChange={(size) => update({ wordFontSize: size })} />
      </div>

      <QuranSettings>
        <SurahPicker />
        <ScriptPicker value={settings.wordScript} onChange={(script) => update({ wordScript: script })} />
        <label>
          অনুবাদ
          <select value={settings.translation} onChange={(e) => update({ translation: Number(e.target.value) })}>
            {translations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label>
          তাফসীর
          <select value={settings.tafsir} onChange={(e) => update({ tafsir: Number(e.target.value) })}>
            {BENGALI_TAFSIRS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <FontSizeControl value={settings.wordFontSize} onChange={(size) => update({ wordFontSize: size })} />
        <BoldToggle value={settings.wordBold} onChange={(bold) => update({ wordBold: bold })} />
        <label className="quranSettingsCheck"><input type="checkbox" checked={settings.showWords} onChange={(e) => update({ showWords: e.target.checked })} /> শব্দে শব্দে অর্থ</label>
        <label className="quranSettingsCheck"><input type="checkbox" checked={settings.showTransliteration} onChange={(e) => update({ showTransliteration: e.target.checked })} /> উচ্চারণ (Transliteration)</label>
        <label className="quranSettingsCheck"><input type="checkbox" checked={settings.showTranslation} onChange={(e) => update({ showTranslation: e.target.checked })} /> বাংলা অনুবাদ</label>
      </QuranSettings>

      <SurahTitle script={settings.wordScript} />

      <div ref={versesRef} className={`quranVerses ${scriptClass(settings.wordScript)}${settings.wordBold ? " quranBold" : ""}`} style={{ ["--word-font" as string]: `${settings.wordFontSize}px` }}>
        {verses.map((verse) => (
          <article
            className={revealedKey === verse.key ? "quranVerse revealed" : "quranVerse"}
            key={verse.key}
            data-key={verse.key}
            onPointerDown={(e) => { pointerStart.current = { x: e.clientX, y: e.clientY }; }}
            onClick={(e) => {
              // A drag to scroll ends in a click too; only a real tap reveals the bar.
              const start = pointerStart.current;
              if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return;
              setRevealedKey(verse.key);
            }}
          >
            <button
              type="button"
              className={tafsirKey === verse.key ? "tafsirBar active" : "tafsirBar"}
              onClick={() => setTafsirKey(verse.key)}
              aria-label={`তাফসীর দেখুন ${verse.key}`}
              title="তাফসীর দেখুন"
            />
            <div className="quranVerseKey">{verse.key}</div>
            {settings.showWords ? (
              <div className="quranWords" dir="rtl">
                {verse.words.map((word) =>
                  word.type === "end" ? (
                    <span className="quranAyahEnd" key={word.id}>{arabicNumber(verse.number)}</span>
                  ) : (
                    <span className="quranWord" key={word.id}>
                      <span className="quranArabic">{textFor(settings.wordScript, word.arabic, word.uthmani)}</span>
                      {settings.showTransliteration && <small className="quranTranslit" dir="ltr">{word.transliteration}</small>}
                      <small dir="ltr">{word.bangla}</small>
                    </span>
                  )
                )}
              </div>
            ) : (
              <p className="quranArabic quranVerseText" dir="rtl">
                {textFor(settings.wordScript, verse.arabic, verse.uthmani)} <span className="quranAyahEnd">{arabicNumber(verse.number)}</span>
              </p>
            )}
            {settings.showTranslation && (
              <p className="quranTranslation">
                <span>{banglaNumber(verse.number)}.</span> {verse.translation}
              </p>
            )}
          </article>
        ))}
      </div>

      {tafsirKey && <TafsirPanel verseKey={tafsirKey} onChange={setTafsirKey} onClose={() => setTafsirKey(null)} />}

      <VersesFooter />
      <QuranCredit showTranslation />
    </section>
  );
}
