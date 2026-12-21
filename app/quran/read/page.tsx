"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { banglaTranslit } from "../../lib/banglaTranslit";
import { BENGALI_TAFSIRS } from "../../lib/quran-tafsirs";
import TafsirPanel from "../TafsirPanel";
import { useQuran } from "../QuranProvider";
import {
  arabicNumber, banglaNumber, BoldToggle, FontSizeControl, HeroSurahNav, QuickToggle, QuranCredit, QuranHero,
  QuranSettings, ScriptPicker, scriptClass, SurahPicker, SurahTitle, textFor, useSwipe, VersesFooter,
} from "../QuranParts";

/**
 * The Quran ayah by ayah, like a printed Bangla Quran: each ayah's Arabic, its
 * pronunciation (উচ্চারণ, a draft worked out by rules) and its meaning.
 */
export default function ReadQuranPage() {
  const { chapter, translations, settings, update, verses } = useQuran();
  const [tafsirKey, setTafsirKey] = useState<string | null>(null);
  const [readingKey, setReadingKey] = useState<string | null>(null);
  const versesRef = useRef<HTMLDivElement>(null);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  // Pronunciation is worked out once per ayah.
  const translit = useMemo(
    () => new Map(verses.map((verse) => [verse.key, verse.plain ? banglaTranslit(verse.plain, verse.number) : ""])),
    [verses]
  );

  // The ayah crossing a line a third of the way down the screen is the one being read.
  useEffect(() => {
    let frame = 0;
    const select = () => {
      frame = 0;
      const rows = versesRef.current?.querySelectorAll<HTMLElement>(".quranReadAyah");
      if (!rows?.length) return;
      const remaining = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
      const line = window.innerHeight * (remaining < 40 ? 0.95 : 0.35);
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        if (rect.bottom >= line) { setReadingKey(row.dataset.key ?? null); break; }
      }
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(select); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [verses]);
  useEffect(() => setReadingKey(null), [settings.surah]);
  const readingAyah = Number(readingKey?.split(":")[1] ?? (verses.length ? 1 : 0));

  // Swipe sideways to change surah.
  useSwipe(
    versesRef,
    () => settings.surah < 114 && update({ surah: settings.surah + 1 }),
    () => settings.surah > 1 && update({ surah: settings.surah - 1 })
  );

  return (
    <section className="panel quranPanel">
      <QuranHero
        eyebrow="আল কুরআন"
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
        <QuickToggle on={settings.readShowTranslit} onChange={(on) => update({ readShowTranslit: on })}>উচ্চারণ</QuickToggle>
        <QuickToggle on={settings.readShowTranslation} onChange={(on) => update({ readShowTranslation: on })}>অনুবাদ</QuickToggle>
        <span className="quranQuickSpacer" />
        <FontSizeControl value={settings.readFontSize} onChange={(size) => update({ readFontSize: size })} />
      </div>

      <QuranSettings>
        <SurahPicker />
        <ScriptPicker value={settings.readScript} onChange={(script) => update({ readScript: script })} />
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
        <FontSizeControl value={settings.readFontSize} onChange={(size) => update({ readFontSize: size })} />
        <BoldToggle value={settings.readBold} onChange={(bold) => update({ readBold: bold })} />
        <label className="quranSettingsCheck"><input type="checkbox" checked={settings.readShowTranslit} onChange={(e) => update({ readShowTranslit: e.target.checked })} /> বাংলা উচ্চারণ (খসড়া)</label>
        <label className="quranSettingsCheck"><input type="checkbox" checked={settings.readShowTranslation} onChange={(e) => update({ readShowTranslation: e.target.checked })} /> বাংলা অনুবাদ</label>
      </QuranSettings>

      {settings.readShowTranslit && (
        <p className="quranDraftNote" role="note">
          <strong>উচ্চারণ খসড়া:</strong> আরবি থেকে নিয়ম মেনে স্বয়ংক্রিয়ভাবে তৈরি, ভুল থাকতে পারে। সঠিক তিলাওয়াতের জন্য আরবি দেখে ও শিক্ষকের কাছে মিলিয়ে নিন।
        </p>
      )}

      <SurahTitle script={settings.readScript} />

      <div
        ref={versesRef}
        className={`quranVerses quranRead ${scriptClass(settings.readScript)}${settings.readBold ? " quranBold" : ""}`}
        style={{ ["--word-font" as string]: `${settings.readFontSize}px` }}
      >
        {verses.map((verse) => {
          const pronunciation = translit.get(verse.key);
          return (
            <article
              className={readingKey === verse.key ? "quranVerse quranReadAyah revealed" : "quranVerse quranReadAyah"}
              key={verse.key}
              data-key={verse.key}
              onPointerDown={(e) => { pointerStart.current = { x: e.clientX, y: e.clientY }; }}
              onClick={(e) => {
                // A drag to scroll ends in a click too; only a real tap selects the ayah.
                const start = pointerStart.current;
                if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return;
                setReadingKey(verse.key);
              }}
            >
              <button
                type="button"
                className={tafsirKey === verse.key ? "tafsirBar active" : "tafsirBar"}
                onClick={() => setTafsirKey(verse.key)}
                aria-label={`তাফসীর দেখুন ${verse.key}`}
                title="তাফসীর দেখুন"
              />
              <p className="quranArabic quranVerseText" dir="rtl">
                {textFor(settings.readScript, verse.arabic, verse.uthmani)} <span className="quranAyahEnd">{arabicNumber(verse.number)}</span>
              </p>
              {settings.readShowTranslit && pronunciation && (
                <p className="quranReadTranslit"><span>{banglaNumber(verse.number)}.</span> {pronunciation}।</p>
              )}
              {settings.readShowTranslation && (
                <p className="quranTranslation"><span>{banglaNumber(verse.number)}.</span> {verse.translation}</p>
              )}
            </article>
          );
        })}
      </div>

      {tafsirKey && <TafsirPanel verseKey={tafsirKey} onChange={setTafsirKey} onClose={() => setTafsirKey(null)} />}

      <VersesFooter />
      <QuranCredit showTranslation />
    </section>
  );
}
