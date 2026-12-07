"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { MushafPage, MushafWord } from "../../lib/quran-types";
import { buildSlots } from "./slots";
import { useQuran } from "../QuranProvider";
import { arabicNumber, banglaNumber, BISMILLAH, QuranCredit } from "../QuranParts";

const LAYOUTS = [
  { id: 1, name: "সৌদি ছাপা · ১৫ লাইন" },
  { id: 6, name: "ইন্দো-পাক · ১৫ লাইন" },
  { id: 7, name: "ইন্দো-পাক · ১৬ লাইন" },
];

/** First ayah of each juz (para) — the same in every printed layout. */
const JUZ_STARTS = [
  "1:1", "2:142", "2:253", "3:93", "4:24", "4:148", "5:82", "6:111", "7:88", "8:41",
  "9:93", "11:6", "12:53", "15:1", "17:1", "18:75", "21:1", "23:1", "25:21", "27:56",
  "29:46", "33:31", "36:28", "39:32", "41:47", "46:1", "51:31", "58:1", "67:1", "78:1",
];

const MIN_FONT = 20;
const MAX_FONT = 48;
const DIGITS = /^[\d٠-٩۰-۹\s]+$/;

export default function HifzPage() {
  const { chapters, settings, update } = useQuran();
  const [data, setData] = useState<MushafPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [totalPages, setTotalPages] = useState<Record<number, number>>({});
  const [pageInput, setPageInput] = useState("");
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const requestId = useRef(0);

  const mushaf = LAYOUTS.some((l) => l.id === settings.hifzMushaf) ? settings.hifzMushaf : 1;
  const page = settings.hifzPage;
  const lastPage = totalPages[mushaf] ?? 604;
  const fontSize = settings.hifzFontSize;

  const goTo = (target: number) => update({ hifzPage: Math.min(Math.max(1, target), lastPage) });

  async function locate(verseKey: string) {
    try {
      const response = await fetch(`/api/quran/mushaf/${mushaf}/locate?key=${verseKey}`);
      const result = await response.json();
      if (result.page) update({ hifzPage: result.page });
    } catch {
      setError("পৃষ্ঠা খুঁজে পাওয়া যায়নি");
    }
  }

  // Number of pages in this layout = page of the last ayah.
  useEffect(() => {
    if (totalPages[mushaf]) return;
    fetch(`/api/quran/mushaf/${mushaf}/locate?key=114:6`)
      .then((response) => response.json())
      .then((result) => result.page && setTotalPages((current) => ({ ...current, [mushaf]: result.page })))
      .catch(() => {});
  }, [mushaf, totalPages]);

  useEffect(() => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    setPageInput(String(page));
    setRevealed(new Set());
    fetch(`/api/quran/mushaf/${mushaf}/pages/${page}`)
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const result = (await response.json()) as MushafPage;
        if (id === requestId.current) setData(result);
      })
      .catch(() => id === requestId.current && setError("পৃষ্ঠা লোড করা যায়নি। আবার চেষ্টা করুন।"))
      .finally(() => id === requestId.current && setLoading(false));
  }, [mushaf, page]);

  useEffect(() => setRevealed(new Set()), [settings.hifzHide]);

  // ← / → turn pages like a book (Arabic pages turn right-to-left).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.closest("input, select, textarea")) return;
      if (event.key === "ArrowLeft") goTo(page + 1);
      if (event.key === "ArrowRight") goTo(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const slots = useMemo(
    () => (data ? buildSlots(data, (id) => chapters.find((c) => c.id === id)?.versesCount) : []),
    [data, chapters]
  );
  const pageChapters = useMemo(
    () => Array.from(new Set(data?.lines.flatMap((line) => line.words.map((w) => w.chapter)) ?? [])),
    [data]
  );
  const chapterName = (id: number) => chapters.find((c) => c.id === id);

  // In memorize mode the first word of each ayah stays visible as a hint.
  const firstWordIds = useMemo(() => {
    const seen = new Set<string>();
    const ids = new Set<number>();
    for (const line of data?.lines ?? []) {
      for (const word of line.words) {
        if (!seen.has(word.verseKey)) {
          seen.add(word.verseKey);
          ids.add(word.id);
        }
      }
    }
    return ids;
  }, [data]);

  function toggleAyah(key: string) {
    setRevealed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function renderWord(word: MushafWord) {
    const hidden = settings.hifzHide && !revealed.has(word.verseKey) && !firstWordIds.has(word.id);
    const onClick = settings.hifzHide ? () => toggleAyah(word.verseKey) : undefined;
    if (word.type === "end") {
      return (
        <span key={word.id} className="mushafAyahEnd" onClick={onClick} title={word.verseKey}>
          {!DIGITS.test(word.text) && <span className="mushafWaqf">{word.text}</span>}
          <span className="quranAyahEnd">{arabicNumber(word.verseNumber)}</span>
        </span>
      );
    }
    return (
      <span key={word.id} className={hidden ? "mushafWord hifzHidden" : "mushafWord"} onClick={onClick}>
        {word.text}
      </span>
    );
  }

  return (
    <section className="panel quranPanel">
      <div className="sectionHeader quranHeader">
        <div>
          <h2>হিফজুল কুরআন</h2>
          <p>পৃষ্ঠা অনুযায়ী মুসহাফ · Indo-Pak script</p>
        </div>
        <div className="bankHeaderActions quranControls">
          <label>
            মুসহাফ
            <select value={mushaf} onChange={(e) => update({ hifzMushaf: Number(e.target.value), hifzPage: 1 })}>
              {LAYOUTS.map((layout) => <option key={layout.id} value={layout.id}>{layout.name}</option>)}
            </select>
          </label>
          <label>
            পারা
            <select value={data?.juz ?? ""} onChange={(e) => locate(JUZ_STARTS[Number(e.target.value) - 1])}>
              {!data && <option value="">…</option>}
              {JUZ_STARTS.map((_, index) => <option key={index} value={index + 1}>পারা {banglaNumber(index + 1)}</option>)}
            </select>
          </label>
          <label>
            সূরা
            <select value={pageChapters[0] ?? ""} onChange={(e) => locate(`${e.target.value}:1`)}>
              {chapters.length === 0 && <option value="">…</option>}
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.id}. {c.nameSimple} · {c.nameBangla}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="quranToggles hifzToggles">
        <div className="mushafPager">
          <button type="button" onClick={() => goTo(page - 1)} disabled={page <= 1}>‹ আগের</button>
          <form onSubmit={(e) => { e.preventDefault(); goTo(Number(pageInput) || page); }}>
            পৃষ্ঠা
            <input type="number" min={1} max={lastPage} value={pageInput} onChange={(e) => setPageInput(e.target.value)} onBlur={() => goTo(Number(pageInput) || page)} />
            / {banglaNumber(lastPage)}
          </form>
          <button type="button" onClick={() => goTo(page + 1)} disabled={page >= lastPage}>পরের ›</button>
        </div>
        <div className="hifzFontControls" role="group" aria-label="Font size">
          <span>ফন্ট</span>
          <button type="button" onClick={() => update({ hifzFontSize: Math.max(MIN_FONT, fontSize - 2) })} disabled={fontSize <= MIN_FONT} aria-label="Smaller text">A−</button>
          <button type="button" onClick={() => update({ hifzFontSize: Math.min(MAX_FONT, fontSize + 2) })} disabled={fontSize >= MAX_FONT} aria-label="Larger text">A+</button>
        </div>
        <label>
          <input type="checkbox" checked={settings.hifzHide} onChange={(e) => update({ hifzHide: e.target.checked })} />
          মুখস্থ যাচাই
        </label>
        {settings.hifzHide && (
          <>
            <button type="button" className="hifzLink" onClick={() => setRevealed(new Set(data?.lines.flatMap((l) => l.words.map((w) => w.verseKey))))}>সব দেখান</button>
            <button type="button" className="hifzLink" onClick={() => setRevealed(new Set())}>সব লুকান</button>
          </>
        )}
      </div>

      {data && mushaf !== 1 && data.layout === "madani" && (
        <p className="mushafNotice">এই পৃষ্ঠার ইন্দো-পাক বিন্যাস পাওয়া যায়নি, তাই সৌদি ছাপার পৃষ্ঠা দেখানো হচ্ছে।</p>
      )}

      <div className="mushafStage">
        {error && <p className="quranError">{error}</p>}
        {data && (
          <article className={loading ? "mushafPage mushafLoading" : "mushafPage"} style={{ ["--mushaf-font" as string]: `${fontSize}px` }}>
            <header className="mushafHeader">
              <span>পারা {banglaNumber(data.juz)}</span>
              <span className="quranArabic">{pageChapters.map((id) => chapterName(id)?.nameArabic).filter(Boolean).join(" · ")}</span>
              <span>{banglaNumber(data.page)}</span>
            </header>
            <div className="mushafLines quranArabic" dir="rtl">
              {slots.map((slot) => {
                if (slot.kind === "surah") {
                  const chapter = chapterName(slot.chapter);
                  return (
                    <div key={`s${slot.chapter}`} className="mushafSurahTitle">
                      <span className="quranArabic">سُوْرَةُ {chapter?.nameArabic ?? slot.chapter}</span>
                    </div>
                  );
                }
                if (slot.kind === "bismillah") return <div key={slot.key} className="mushafBismillah">{BISMILLAH}</div>;
                const realWords = slot.line.words.filter((w) => w.type !== "end").length;
                return (
                  <div key={slot.line.number} className={realWords <= 3 ? "mushafLine mushafLineShort" : "mushafLine"}>
                    {slot.line.words.map(renderWord)}
                  </div>
                );
              })}
            </div>
            <footer className="mushafFooter">{banglaNumber(data.page)}</footer>
          </article>
        )}
        {!data && loading && <p className="quranFooter">লোড হচ্ছে…</p>}
      </div>

      <QuranCredit />
    </section>
  );
}
