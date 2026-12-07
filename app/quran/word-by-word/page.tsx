"use client";

import { useQuran } from "../QuranProvider";
import { arabicNumber, banglaNumber, QuranCredit, SurahPicker, SurahTitle, VersesFooter } from "../QuranParts";

export default function WordByWordPage() {
  const { translations, settings, update, verses } = useQuran();

  return (
    <section className="panel quranPanel">
      <div className="sectionHeader quranHeader">
        <div>
          <h2>শব্দে শব্দে কুরআন</h2>
          <p>শব্দে শব্দে বাংলা অর্থ · Indo-Pak script · Quran Foundation</p>
        </div>
        <div className="bankHeaderActions quranControls">
          <SurahPicker />
          <label>
            Translation
            <select value={settings.translation} onChange={(e) => update({ translation: Number(e.target.value) })}>
              {translations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="quranToggles">
        <label><input type="checkbox" checked={settings.showWords} onChange={(e) => update({ showWords: e.target.checked })} /> শব্দে শব্দে অর্থ</label>
        <label><input type="checkbox" checked={settings.showTransliteration} onChange={(e) => update({ showTransliteration: e.target.checked })} /> Transliteration</label>
        <label><input type="checkbox" checked={settings.showTranslation} onChange={(e) => update({ showTranslation: e.target.checked })} /> বাংলা অনুবাদ</label>
      </div>

      <SurahTitle />

      <div className="quranVerses">
        {verses.map((verse) => (
          <article className="quranVerse" key={verse.key}>
            <div className="quranVerseKey">{verse.key}</div>
            {settings.showWords ? (
              <div className="quranWords" dir="rtl">
                {verse.words.map((word) =>
                  word.type === "end" ? (
                    <span className="quranAyahEnd" key={word.id}>{arabicNumber(verse.number)}</span>
                  ) : (
                    <span className="quranWord" key={word.id}>
                      <span className="quranArabic">{word.arabic}</span>
                      {settings.showTransliteration && <small className="quranTranslit" dir="ltr">{word.transliteration}</small>}
                      <small dir="ltr">{word.bangla}</small>
                    </span>
                  )
                )}
              </div>
            ) : (
              <p className="quranArabic quranVerseText" dir="rtl">
                {verse.arabic} <span className="quranAyahEnd">{arabicNumber(verse.number)}</span>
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

      <VersesFooter />
      <QuranCredit showTranslation />
    </section>
  );
}
