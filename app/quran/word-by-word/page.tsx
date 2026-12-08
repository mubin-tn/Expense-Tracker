"use client";

import { useRef, useState } from "react";
import { BENGALI_TAFSIRS } from "../../lib/quran-tafsirs";
import TafsirPanel from "../TafsirPanel";
import { useQuran } from "../QuranProvider";
import { arabicNumber, banglaNumber, BoldToggle, FontSizeControl, QuranCredit, QuranSettings, ScriptPicker, scriptClass, SurahPicker, SurahTitle, textFor, useSwipe, VersesFooter } from "../QuranParts";

export default function WordByWordPage() {
  const { translations, settings, update, verses } = useQuran();
  const [tafsirKey, setTafsirKey] = useState<string | null>(null);
  // Swipe sideways to change surah.
  const versesRef = useRef<HTMLDivElement>(null);
  useSwipe(
    versesRef,
    () => settings.surah < 114 && update({ surah: settings.surah + 1 }),
    () => settings.surah > 1 && update({ surah: settings.surah - 1 })
  );

  return (
    <section className="panel quranPanel">
      <div className="sectionHeader quranHeader">
        <div>
          <h2>শব্দে শব্দে কুরআন</h2>
          <p>শব্দে শব্দে বাংলা অর্থ · ইন্দো-পাক বা আরবি (উসমানী) লিপি</p>
        </div>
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
          <article className="quranVerse" key={verse.key}>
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
