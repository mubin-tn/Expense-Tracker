"use client";

import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MushafPage, MushafWord, QuranScript } from "../../lib/quran-types";
import { buildSlots } from "./slots";
import { CloseOnBack, useBodyScrollLock } from "../../components/Modal";
import { useQuran } from "../QuranProvider";
import { arabicNumber, banglaNumber, bismillahFor, BoldToggle, FontSizeControl, QuickToggle, QuranCredit, QuranHero, QuranSettings, ScriptPicker, scriptClass, textFor } from "../QuranParts";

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

/** Pages already fetched (and the ones being fetched), shared across visits to the page. */
const pageCache = new Map<string, Promise<MushafPage>>();
/** The same pages once loaded, for drawing the page underneath while you drag. */
const pageData = new Map<string, MushafPage>();
function loadPage(mushaf: number, page: number) {
  const key = `${mushaf}:${page}`;
  let request = pageCache.get(key);
  if (!request) {
    request = fetch(`/api/quran/mushaf/${mushaf}/pages/${page}`).then((response) => {
      if (!response.ok) throw new Error();
      return response.json() as Promise<MushafPage>;
    });
    request.then((result) => pageData.set(key, result)).catch(() => {});
    request.catch(() => pageCache.delete(key));
    pageCache.set(key, request);
  }
  return request;
}

type Dir = "next" | "prev";
const FOLD_MS = 450;

/** Puts a page at `progress` of a turn (0 flat, 1 turned right over). */
function pose(sheet: HTMLElement, dir: Dir, progress: number, animate: boolean, ms = FOLD_MS) {
  sheet.style.transition = animate ? `transform ${ms}ms cubic-bezier(.35,.6,.2,1)` : "none";
  sheet.style.transformOrigin = dir === "next" ? "right center" : "left center";
  sheet.style.transform = progress ? `rotateY(${(dir === "next" ? 1 : -1) * progress * 180}deg)` : "";
  sheet.style.setProperty("--fold", String(Math.min(1, progress * 1.6)));
  sheet.classList.toggle("foldNext", progress > 0 && dir === "next");
  sheet.classList.toggle("foldPrev", progress > 0 && dir === "prev");
}

/**
 * Turns the current page like a real book page: it folds around the spine
 * (3D rotation) as you drag, darkening as it lifts, and the page underneath
 * shows through. Next folds from the left edge over to the right (Arabic books
 * open right to left); previous folds the other way. Let go past a quarter to
 * finish the turn; otherwise the page falls back flat. `flip` plays the same
 * fold for the buttons and arrow keys.
 */
function usePageFold(options: {
  stageRef: RefObject<HTMLElement | null>;
  sheet: () => HTMLElement | null;
  canTurn: (dir: Dir) => boolean;
  onReveal: (dir: Dir | null) => void;
  onTurned: (dir: Dir) => void;
}) {
  const latest = useRef(options);
  latest.current = options;
  const busy = useRef(false);

  /** Completes the turn from wherever the page is, then hands over to the new page. */
  const finishRef = useRef((sheet: HTMLElement, dir: Dir, from: number) => {
    busy.current = true;
    const ms = Math.max(160, FOLD_MS * (1 - Math.min(from, 1)));
    pose(sheet, dir, 1, true, ms);
    setTimeout(() => {
      busy.current = false;
      latest.current.onTurned(dir);
    }, ms);
  });

  useEffect(() => {
    const stage = latest.current.stageRef.current;
    if (!stage) return;
    let start: { x: number; y: number; id: number } | null = null;
    let horizontal: boolean | null = null;
    let dir: Dir | null = null;
    let sheet: HTMLElement | null = null;
    let width = 1;
    let dragged = false;

    const down = (event: PointerEvent) => {
      if (busy.current || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
      if ((event.target as HTMLElement).closest("input, select, textarea, button, .hifzFocusBar")) return;
      sheet = latest.current.sheet();
      if (!sheet) return;
      start = { x: event.clientX, y: event.clientY, id: event.pointerId };
      horizontal = null;
      dir = null;
      dragged = false;
      width = sheet.offsetWidth || 1;
    };
    const move = (event: PointerEvent) => {
      if (!start || !sheet || event.pointerId !== start.id) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (horizontal === null && Math.hypot(dx, dy) > 10) {
        horizontal = Math.abs(dx) > Math.abs(dy) * 1.3;
        if (horizontal) {
          dragged = true;
          stage.classList.add("isFolding");
          try { stage.setPointerCapture(event.pointerId); } catch { /* not capturable */ }
        }
      }
      if (!horizontal) return;
      const next: Dir = dx > 0 ? "next" : "prev";
      const allowed = latest.current.canTurn(next);
      if (next !== dir) {
        dir = next;
        latest.current.onReveal(allowed ? next : null);
      }
      // At the first or last page the corner only lifts a little.
      const progress = Math.min(1, Math.abs(dx) / (width * 0.95));
      pose(sheet, next, allowed ? progress : Math.min(progress, 0.05), false);
    };
    const end = (event: PointerEvent, cancelled = false) => {
      if (!start || event.pointerId !== start.id) return;
      const dx = event.clientX - start.x;
      const wasHorizontal = horizontal;
      const turning = dir;
      const target = sheet;
      start = null;
      horizontal = null;
      dir = null;
      stage.classList.remove("isFolding");
      if (!wasHorizontal || !turning || !target) return;
      const progress = Math.abs(dx) / (width * 0.95);
      if (!cancelled && progress > 0.22 && latest.current.canTurn(turning)) {
        finishRef.current(target, turning, progress);
      } else {
        pose(target, turning, 0, true, 260);
        setTimeout(() => latest.current.onReveal(null), 260);
      }
    };
    const up = (event: PointerEvent) => end(event);
    const cancel = (event: PointerEvent) => end(event, true);
    // A drag must not also count as a tap (revealing an ayah or the controls).
    const click = (event: MouseEvent) => {
      if (!dragged) return;
      dragged = false;
      event.stopPropagation();
      event.preventDefault();
    };

    stage.addEventListener("pointerdown", down);
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", cancel);
    stage.addEventListener("click", click, true);
    return () => {
      stage.removeEventListener("pointerdown", down);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", cancel);
      stage.removeEventListener("click", click, true);
    };
  }, []);

  /** Plays a whole turn; false when it can't (no page on screen, or already turning). */
  return function flip(dir: Dir) {
    const sheet = latest.current.sheet();
    if (busy.current || !sheet || !latest.current.canTurn(dir)) return false;
    busy.current = true;
    latest.current.onReveal(dir);
    pose(sheet, dir, 0, false);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      busy.current = false;
      finishRef.current(sheet, dir, 0);
    }));
    return true;
  };
}

/** Full-screen extras while focus mode is open: no page scroll, screen kept awake, Back/Esc close. */
function FocusChrome({ onClose }: { onClose: () => void }) {
  useBodyScrollLock();
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((value) => { lock = value; }).catch(() => {});
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      lock?.release().catch(() => {});
    };
  }, []);
  return <CloseOnBack onClose={onClose} />;
}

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

  // Which way the last turn went, so the new page slides in from that side.
  const turn = useRef<"next" | "prev" | null>(null);
  const goTo = (target: number, slide = true) => {
    const next = Math.min(Math.max(1, target), lastPage);
    turn.current = slide && next !== page ? (next > page ? "next" : "prev") : null;
    // Show an already-loaded page at once, so a finished fold never flashes the old page.
    const ready = pageData.get(`${mushaf}:${next}`);
    if (ready && !slide) setData(ready);
    update({ hifzPage: next });
  };
  const [focus, setFocus] = useState(false);
  const [controls, setControls] = useState(true);
  const [slider, setSlider] = useState<number | null>(null);

  // Swipe to turn pages, like a printed mushaf (right-to-left).
  const stageRef = useRef<HTMLDivElement>(null);
  // The page folds like a book page; the page it turns to shows underneath.
  const deckRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<Dir | null>(null);
  const flip = usePageFold({
    stageRef,
    sheet: () => deckRef.current?.querySelector<HTMLElement>(".mushafPage.isCurrent") ?? null,
    canTurn: (dir) => (dir === "next" ? page < lastPage : page > 1),
    onReveal: setDragging,
    onTurned: (dir) => {
      setDragging(null);
      goTo(dir === "next" ? page + 1 : page - 1, false);
    },
  });
  /** Turn one page with the fold (falls back to a plain turn if the page isn't on screen). */
  const turnPage = (dir: Dir) => {
    if (!flip(dir)) goTo(dir === "next" ? page + 1 : page - 1);
  };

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
    loadPage(mushaf, page)
      .then((result) => {
        if (id !== requestId.current) return;
        setData(result);
        // Fetch the pages either side now, so the next turn is instant.
        if (page < lastPage) loadPage(mushaf, page + 1).catch(() => {});
        if (page > 1) loadPage(mushaf, page - 1).catch(() => {});
      })
      .catch(() => id === requestId.current && setError("পৃষ্ঠা লোড করা যায়নি। আবার চেষ্টা করুন।"))
      .finally(() => id === requestId.current && setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mushaf, page]);

  // Focus mode: the controls fade after a few seconds; a tap on the page brings them back.
  useEffect(() => {
    if (!focus || !controls) return;
    const timer = setTimeout(() => setControls(false), 3500);
    return () => clearTimeout(timer);
  }, [focus, controls, page]);
  function openFocus() {
    setControls(true);
    setFocus(true);
  }

  useEffect(() => setRevealed(new Set()), [settings.hifzHide]);

  // ← / → turn pages like a book (Arabic pages turn right-to-left).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.closest("input, select, textarea")) return;
      if (event.key === "ArrowLeft") turnPage("next");
      if (event.key === "ArrowRight") turnPage("prev");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const versesCount = (id: number) => chapters.find((c) => c.id === id)?.versesCount;
  const slots = useMemo(
    () => (data ? buildSlots(data, (id) => chapters.find((c) => c.id === id)?.versesCount) : []),
    [data, chapters]
  );
  // While dragging, the page being turned to (if it has loaded).
  const underPage = dragging ? pageData.get(`${mushaf}:${dragging === "next" ? page + 1 : page - 1}`) ?? null : null;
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
      const value = String(Math.min(1, 0.98 / widest));
      container.style.setProperty("--fit", value);
      // The page shown underneath while turning uses the same fit.
      deckRef.current?.style.setProperty("--fit", value);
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

  const sheetProps = {
    script: settings.hifzScript,
    bold: settings.hifzBold,
    fontSize,
    chapterName,
  };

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
            <button type="button" onClick={() => turnPage("prev")} disabled={page <= 1} aria-label="আগের পৃষ্ঠা" title="আগের পৃষ্ঠা">‹</button>
            <form onSubmit={(e) => { e.preventDefault(); goTo(Number(pageInput) || page); }}>
              <input type="number" inputMode="numeric" min={1} max={lastPage} value={pageInput} onChange={(e) => setPageInput(e.target.value)} onBlur={() => goTo(Number(pageInput) || page)} aria-label="পৃষ্ঠা নম্বর" />
            </form>
            <button type="button" onClick={() => turnPage("next")} disabled={page >= lastPage} aria-label="পরের পৃষ্ঠা" title="পরের পৃষ্ঠা">›</button>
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
        <button type="button" className="quranChip plain hifzFocusOpen" onClick={openFocus}>⛶ Focus mode</button>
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

      {focus && <FocusChrome onClose={() => setFocus(false)} />}
      <div
        ref={stageRef}
        className={`mushafStage${focus ? " mushafFocus" : ""}${focus && !controls ? " controlsHidden" : ""}`}
        onClick={(event) => {
          if (!focus) return;
          // A tap on the page (not on a word or a control) shows or hides the controls.
          if ((event.target as HTMLElement).closest(".mushafWord, .mushafAyahEnd, .hifzFocusBar, button, input")) return;
          setControls((shown) => !shown);
        }}
      >
        {focus && (
          <div className="hifzFocusBar top" onClick={(event) => event.stopPropagation()}>
            <div>
              <strong>{pageChapters.map((id) => chapterName(id)?.nameSimple ?? id).join(" · ") || "…"}</strong>
              <small>পারা {banglaNumber(data?.juz ?? 0)} · পৃষ্ঠা {banglaNumber(page)} / {banglaNumber(lastPage)}</small>
            </div>
            <button type="button" onClick={() => setFocus(false)} aria-label="Close focus mode">✕</button>
          </div>
        )}
        {error && <p className="quranError">{error}</p>}
        {data && (
          <div className="mushafDeck" ref={deckRef}>
            {underPage && <MushafSheet key={`under-${underPage.page}`} {...sheetProps} data={underPage} slots={buildSlots(underPage, versesCount)} className="isUnder" />}
            <MushafSheet
              key={`${mushaf}-${data.page}`}
              {...sheetProps}
              data={data}
              slots={slots}
              linesRef={linesRef}
              renderWord={renderWord}
              className={`isCurrent${loading ? " mushafLoading" : ""}${turn.current ? ` turn-${turn.current}` : ""}`}
            />
          </div>
        )}
        {!data && loading && <p className="quranFooter">লোড হচ্ছে…</p>}
        {focus && (
          <div className="hifzFocusBar bottom" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="hifzTurn" onClick={() => turnPage("next")} disabled={page >= lastPage} aria-label="পরের পৃষ্ঠা">‹</button>
            <label className="hifzSlider">
              <input
                type="range"
                dir="rtl"
                min={1}
                max={lastPage}
                value={slider ?? page}
                onChange={(event) => setSlider(Number(event.target.value))}
                onPointerUp={() => { if (slider) goTo(slider); setSlider(null); }}
                onKeyUp={() => { if (slider) goTo(slider); setSlider(null); }}
                aria-label="পৃষ্ঠা"
              />
              <span>{banglaNumber(slider ?? page)}</span>
            </label>
            <button type="button" className="hifzTurn" onClick={() => turnPage("prev")} disabled={page <= 1} aria-label="আগের পৃষ্ঠা">›</button>
            <div className="hifzFocusTools">
              <QuickToggle on={settings.hifzHide} onChange={(on) => update({ hifzHide: on })}>মুখস্থ</QuickToggle>
              <FontSizeControl value={fontSize} onChange={(size) => update({ hifzFontSize: size })} />
            </div>
          </div>
        )}
      </div>

      <QuranCredit />
    </section>
  );
}

/**
 * One printed mushaf page. The current page passes `renderWord` (memorize mode,
 * taps) and `linesRef` (line fitting); the page shown underneath while turning
 * uses plain words and copies the current page's fit.
 */
function MushafSheet({ data, slots, script, bold, fontSize, chapterName, className, linesRef, renderWord }: {
  data: MushafPage;
  slots: ReturnType<typeof buildSlots>;
  script: QuranScript;
  bold: boolean;
  fontSize: number;
  chapterName: (id: number) => { nameArabic: string } | undefined;
  className: string;
  linesRef?: React.RefObject<HTMLDivElement | null>;
  renderWord?: (word: MushafWord) => React.ReactNode;
}) {
  const chaptersOnPage = Array.from(new Set(data.lines.flatMap((line) => line.words.map((word) => word.chapter))));
  const plainWord = (word: MushafWord) =>
    word.type === "end"
      ? <span key={word.id} className="mushafAyahEnd"><span className="quranAyahEnd">{arabicNumber(word.verseNumber)}</span></span>
      : <span key={word.id} className="mushafWord">{textFor(script, word.text, word.uthmani)}</span>;
  return (
    <article
      className={`mushafPage ${scriptClass(script)}${bold ? " quranBold" : ""} ${className}`}
      style={{ ["--mushaf-font" as string]: `${fontSize}px` }}
      aria-hidden={className.includes("isUnder") || undefined}
    >
      <header className="mushafHeader">
        <span>পারা {banglaNumber(data.juz)}</span>
        <span className="quranArabic">{chaptersOnPage.map((id) => chapterName(id)?.nameArabic).filter(Boolean).join(" · ")}</span>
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
          if (slot.kind === "bismillah") return <div key={slot.key} className="mushafBismillah">{bismillahFor(script)}</div>;
          const realWords = slot.line.words.filter((w) => w.type !== "end").length;
          return (
            <div key={slot.line.number} className={realWords <= 3 ? "mushafLine mushafLineShort" : "mushafLine"}>
              {slot.line.words.map(renderWord ?? plainWord)}
            </div>
          );
        })}
      </div>
      <footer className="mushafFooter">{banglaNumber(data.page)}</footer>
    </article>
  );
}
