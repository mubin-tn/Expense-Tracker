"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MushafPage, MushafWord } from "../../lib/quran-types";
import { buildSlots } from "./slots";
import { useQuran } from "../QuranProvider";
import { arabicNumber, banglaNumber, bismillahFor, BoldToggle, FontSizeControl, QuickToggle, QuranCredit, QuranHero, QuranSettings, ScriptPicker, scriptClass, textFor, useSwipe } from "../QuranParts";

const LAYOUTS = [
  { id: 1, name: "সৌদি ছাপা · ১৫ লাইন" },
  { id: 6, name: "ইন্দো-পাক · ১৫ লাইন" },
];

/** First ayah of each juz (para) — the same in every printed layout. */
const JUZ_STARTS = [
  "1:1", "2:142", "2:253", "3:93", "4:24", "4:148", "5:82", "6:111", "7:88", "8:41",
  "9:93", "11:6", "12:53", "15:1", "17:1", "18:75", "21:1", "23:1", "25:21", "27:56",
  "29:46", "33:31", "36:28", "39:32", "41:47", "46:1", "51:31", "58:1", "67:1", "78:1",
];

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

  // Swipe to turn pages, like a printed mushaf (right-to-left).
  const stageRef = useRef<HTMLDivElement>(null);
  useSwipe(stageRef, () => goTo(page + 1), () => goTo(page - 1));

  async function locate(verseKey: string) {
    try {
      const response = await fetch(`/api/quran/mushaf/${mushaf}/locate?key=${verseKey}`);
      const result = await response.json();
      if (result.page) update({ hifzPage: result.page });
    } catch {
      setError("পৃষ্ঠা খুঁজে পাওয়া যায়নি");
    }
  }

  // Switching mushaf keeps your place: open the page of the new mushaf that
  // holds the first ayah of the page you are reading (page numbers differ).
  async function changeMushaf(next: number) {
    const verseKey = data?.lines.flatMap((line) => line.words).find((word) => word.verseKey)?.verseKey;
    let nextPage = page;
    if (verseKey) {
      try {
        const response = await fetch(`/api/quran/mushaf/${next}/locate?key=${verseKey}`);
        const result = await response.json();
        if (result.page) nextPage = result.page;
      } catch {
        // Keep the same page number if the ayah cannot be found.
      }
    }
    update({ hifzMushaf: next, hifzPage: nextPage });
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
  // Mushaf lines must never wrap. Shrink the page's text just enough that the
  // widest line fits, re-measuring on resize and once the Arabic font loads.
  const linesRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const container = linesRef.current;
    if (!container) return;
    const fit = () => {
      container.style.setProperty("--fit", "1");
      let widest = 1;
      container.querySelectorAll<HTMLElement>(".mushafLine").forEach((line) => {
        widest = Math.max(widest, line.scrollWidth / line.clientWidth);
      });
      container.style.setProperty("--fit", String(Math.min(1, 0.98 / widest)));
    };
    fit();
    document.fonts?.ready.then(fit);
    // Only width matters; fitting changes the height, which must not re-trigger.
    let lastWidth = container.clientWidth;
    const observer = new ResizeObserver(() => {
      if (container.clientWidth === lastWidth) return;
      lastWidth = container.clientWidth;
      fit();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [slots, fontSize, settings.hifzScript]);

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
          {/* Indo-Pak puts waqf signs on the ayah end; Uthmani text already carries them in the words. */}
          {settings.hifzScript === "indopak" && !DIGITS.test(word.text) && <span className="mushafWaqf">{word.text}</span>}
          <span className="quranAyahEnd">{arabicNumber(word.verseNumber)}</span>
        </span>
      );
    }
    return (
      <span key={word.id} className={hidden ? "mushafWord hifzHidden" : "mushafWord"} onClick={onClick}>
        {textFor(settings.hifzScript, word.text, word.uthmani)}
      </span>
    );
  }

  return (
    <section className="panel quranPanel">
      <QuranHero
        eyebrow="হিফজুল কুরআন"
        title={pageChapters.length ? pageChapters.map((id) => chapterName(id)?.nameSimple ?? id).join(" · ") : "…"}
        meta={
          <>
            {data && <span>পারা {banglaNumber(data.juz)}</span>}
            <span>পৃষ্ঠা {banglaNumber(page)} / {banglaNumber(lastPage)}</span>
            <span>{LAYOUTS.find((layout) => layout.id === mushaf)?.name}</span>
            {loading && <span className="quranHeroNow">লোড হচ্ছে…</span>}
          </>
        }
        progress={page / lastPage}
        actions={
          <div className="heroNav">
            <button type="button" onClick={() => goTo(page - 1)} disabled={page <= 1} aria-label="আগের পৃষ্ঠা" title="আগের পৃষ্ঠা">‹</button>
            <form onSubmit={(e) => { e.preventDefault(); goTo(Number(pageInput) || page); }}>
              <input type="number" inputMode="numeric" min={1} max={lastPage} value={pageInput} onChange={(e) => setPageInput(e.target.value)} onBlur={() => goTo(Number(pageInput) || page)} aria-label="পৃষ্ঠা নম্বর" />
            </form>
            <button type="button" onClick={() => goTo(page + 1)} disabled={page >= lastPage} aria-label="পরের পৃষ্ঠা" title="পরের পৃষ্ঠা">›</button>
          </div>
        }
      />

      <div className="quranQuickBar">
        <QuickToggle on={settings.hifzHide} onChange={(on) => update({ hifzHide: on })}>মুখস্থ যাচাই</QuickToggle>
        {settings.hifzHide && (
          <>
            <button type="button" className="quranChip plain" onClick={() => setRevealed(new Set(data?.lines.flatMap((l) => l.words.map((w) => w.verseKey))))}>সব দেখান</button>
            <button type="button" className="quranChip plain" onClick={() => setRevealed(new Set())}>সব লুকান</button>
          </>
        )}
        <span className="quranQuickSpacer" />
        <FontSizeControl value={fontSize} onChange={(size) => update({ hifzFontSize: size })} />
      </div>

      <QuranSettings>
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
        <label>
          মুসহাফ
          <select value={mushaf} onChange={(e) => changeMushaf(Number(e.target.value))}>
            {LAYOUTS.map((layout) => <option key={layout.id} value={layout.id}>{layout.name}</option>)}
          </select>
        </label>
        <ScriptPicker value={settings.hifzScript} onChange={(script) => update({ hifzScript: script })} />
        <FontSizeControl value={fontSize} onChange={(size) => update({ hifzFontSize: size })} />
        <BoldToggle value={settings.hifzBold} onChange={(bold) => update({ hifzBold: bold })} />
        <label className="quranSettingsCheck">
          <input type="checkbox" checked={settings.hifzHide} onChange={(e) => update({ hifzHide: e.target.checked })} />
          মুখস্থ যাচাই (আয়াত লুকান)
        </label>
      </QuranSettings>

      {data && mushaf !== 1 && data.layout === "madani" && (
        <p className="mushafNotice">এই পৃষ্ঠার ইন্দো-পাক বিন্যাস পাওয়া যায়নি, তাই সৌদি ছাপার পৃষ্ঠা দেখানো হচ্ছে।</p>
      )}

      <div ref={stageRef} className="mushafStage">
        {error && <p className="quranError">{error}</p>}
        {data && (
          <article className={`mushafPage ${scriptClass(settings.hifzScript)}${settings.hifzBold ? " quranBold" : ""}${loading ? " mushafLoading" : ""}`} style={{ ["--mushaf-font" as string]: `${fontSize}px` }}>
            <header className="mushafHeader">
              <span>পারা {banglaNumber(data.juz)}</span>
              <span className="quranArabic">{pageChapters.map((id) => chapterName(id)?.nameArabic).filter(Boolean).join(" · ")}</span>
              <span>{banglaNumber(data.page)}</span>
            </header>
            <div ref={linesRef} className="mushafLines quranArabic" dir="rtl">
              {slots.map((slot) => {
                if (slot.kind === "surah") {
                  const chapter = chapterName(slot.chapter);
                  return (
                    <div key={`s${slot.chapter}`} className="mushafSurahTitle">
                      <span className="quranArabic">سُوْرَةُ {chapter?.nameArabic ?? slot.chapter}</span>
                    </div>
                  );
                }
                if (slot.kind === "bismillah") return <div key={slot.key} className="mushafBismillah">{bismillahFor(settings.hifzScript)}</div>;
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
