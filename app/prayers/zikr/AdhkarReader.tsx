"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CloseOnBack, useBodyScrollLock } from "../../components/Modal";
import { ADHKAR_ITEMS, ADHKAR_KEYS, forTime, type AdhkarEntry, type AdhkarTime } from "../../lib/zikr";

const SOURCE_URL = "https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB";
const VIEW_KEY = "adhkar.view";

/**
 * Bangla transliteration and meaning: a draft written for this app from the
 * Arabic (and the English), not yet checked by a scholar; the reader says so.
 * Replace public/data/adhkar-bn.json when a trusted Bangla source is found.
 */
type BanglaEntry = { order: number; transliteration: string; meaning: string };
type Lang = "bn" | "en";

// The text is loaded once per visit and shared by every opening of the reader.
const once = <T,>(url: string) => {
  let promise: Promise<T> | null = null;
  return () => {
    promise ??= fetch(url)
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .catch((error) => { promise = null; throw error; });
    return promise;
  };
};
const loadEntries = once<AdhkarEntry[]>("/data/adhkar.json");
const loadBangla = once<BanglaEntry[]>("/data/adhkar-bn.json");

/** How many repeats are left per entry, kept per day and time so closing the reader keeps your place. */
function useRemaining(day: string, time: AdhkarTime) {
  const key = `adhkar.left.${day}.${time}`;
  const [left, setLeft] = useState<Record<number, number>>({});
  useEffect(() => {
    try { setLeft(JSON.parse(localStorage.getItem(key) ?? "{}")); } catch { setLeft({}); }
  }, [key]);
  const save = (next: Record<number, number>) => {
    setLeft(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage full or off */ }
  };
  return [left, save] as const;
}

/**
 * The morning or evening adhkar in full: Arabic, transliteration, meaning,
 * virtue and source, with a tap counter for the repeats. Finishing the entries
 * behind a checklist item ticks that item. Repeats of an entry that is also on
 * the zikr counter (istighfar) are passed to `onCount` as they are read.
 */
export default function AdhkarReader({ time, day, focusOrder, ticked, onTick, onCount, onClose }: {
  time: AdhkarTime;
  day: string;
  focusOrder: number | null;
  ticked: string[];
  onTick: (keys: string[]) => void;
  /** Repeats read of an entry (not undone: tapping a finished entry starts it again without taking any away). */
  onCount?: (order: number, read: number) => void;
  onClose: () => void;
}) {
  useBodyScrollLock();
  const [entries, setEntries] = useState<AdhkarEntry[] | null>(null);
  const [error, setError] = useState(false);
  const [left, setLeft] = useRemaining(day, time);
  const [view, setView] = useState({ transliteration: true, meaning: true, lang: "bn" as Lang });
  const [bangla, setBangla] = useState<Map<number, BanglaEntry> | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { setView((current) => ({ ...current, ...JSON.parse(localStorage.getItem(VIEW_KEY) ?? "{}") })); } catch { /* keep defaults */ }
  }, []);
  function toggleView(part: "transliteration" | "meaning") {
    const next = { ...view, [part]: !view[part] };
    setView(next);
    localStorage.setItem(VIEW_KEY, JSON.stringify(next));
  }
  function setLang(lang: Lang) {
    const next = { ...view, lang };
    setView(next);
    localStorage.setItem(VIEW_KEY, JSON.stringify(next));
  }

  useEffect(() => {
    loadEntries().then(setEntries).catch(() => setError(true));
    // Without the Bangla file the reader falls back to English.
    loadBangla().then((rows) => setBangla(new Map(rows.map((row) => [row.order, row])))).catch(() => setBangla(new Map()));
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const list = useMemo(() => entries?.filter((entry) => forTime(entry, time)) ?? [], [entries, time]);
  const remaining = (entry: AdhkarEntry) => left[entry.order] ?? entry.count;
  const doneCount = list.filter((entry) => remaining(entry) === 0).length;

  // Jump to the entry a checklist item was opened from.
  useEffect(() => {
    if (!list.length || !focusOrder) return;
    bodyRef.current?.querySelector(`[data-order="${focusOrder}"]`)?.scrollIntoView({ block: "start" });
  }, [list.length, focusOrder]);

  /** Checklist items whose entries are all finished, added to what is ticked. */
  function withFinished(next: Record<number, number>) {
    const finished = (order: number) => (next[order] ?? list.find((entry) => entry.order === order)?.count ?? 1) === 0;
    const add = ADHKAR_ITEMS.filter((item) => !ticked.includes(item.key) && item.orders.every(finished)).map((item) => item.key);
    return add.length ? [...ticked, ...add] : null;
  }

  function count(entry: AdhkarEntry) {
    const now = remaining(entry);
    const next = { ...left, [entry.order]: now === 0 ? entry.count : now - 1 }; // tap a finished one to start again
    setLeft(next);
    if (now > 0) onCount?.(entry.order, 1);
    try { navigator.vibrate?.(next[entry.order] === 0 ? [50, 60, 50] : 10); } catch { /* no vibration */ }
    const keys = withFinished(next);
    if (keys) onTick(keys);
  }

  function finishAll() {
    for (const entry of list) {
      if (remaining(entry) > 0) onCount?.(entry.order, remaining(entry));
    }
    setLeft(Object.fromEntries(list.map((entry) => [entry.order, 0])));
    onTick(ADHKAR_KEYS);
  }

  return (
    <>
      <div className="tafsirBackdrop" onClick={onClose} />
      <CloseOnBack onClose={onClose} />
      <aside className={`tafsirPanel adhkarReader ${time}`} role="dialog" aria-label={time === "morning" ? "Morning adhkar" : "Evening adhkar"}>
        <header className="tafsirHead adhkarReaderHead">
          <div>
            <strong>{time === "morning" ? "Morning adhkar" : "Evening adhkar"}</strong>
            <span>{entries ? `${doneCount} of ${list.length} done` : "Loading…"}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="adhkarReaderBar"><span style={{ width: `${list.length ? (doneCount / list.length) * 100 : 0}%` }} /></div>

        <div className="adhkarReaderTools">
          <div className="adhkarLang" role="radiogroup" aria-label="Transliteration and meaning language">
            {([["bn", "বাংলা"], ["en", "English"]] as const).map(([lang, label]) => (
              <button key={lang} type="button" role="radio" aria-checked={view.lang === lang} className={view.lang === lang ? "active" : ""} onClick={() => setLang(lang)}>{label}</button>
            ))}
          </div>
          <button type="button" className={view.transliteration ? "quranChip on" : "quranChip"} aria-pressed={view.transliteration} onClick={() => toggleView("transliteration")}>
            <span className="quranChipDot" aria-hidden="true" />{view.lang === "bn" ? "উচ্চারণ" : "Transliteration"}
          </button>
          <button type="button" className={view.meaning ? "quranChip on" : "quranChip"} aria-pressed={view.meaning} onClick={() => toggleView("meaning")}>
            <span className="quranChipDot" aria-hidden="true" />{view.lang === "bn" ? "অর্থ" : "Meaning"}
          </button>
        </div>
        {view.lang === "bn" && (
          <p className="adhkarDraftNote">বাংলা উচ্চারণ ও অর্থ খসড়া — এখনো কোনো আলেম যাচাই করেননি। সন্দেহ হলে আরবি পাঠ ও নির্ভরযোগ্য অনুবাদ দেখুন।</p>
        )}

        <div className="tafsirBody adhkarReaderBody" ref={bodyRef}>
          {error && <p className="quranError">Couldn&apos;t load the adhkar. Check your connection and open it again.</p>}
          {!entries && !error && <p className="tafsirMuted">Loading…</p>}
          {list.map((entry, index) => {
            const now = remaining(entry);
            const done = now === 0;
            const bn = view.lang === "bn" ? bangla?.get(entry.order) : undefined;
            return (
              <article key={entry.order} data-order={entry.order} className={`adhkarEntry${done ? " done" : ""}${entry.order === focusOrder ? " focused" : ""}`}>
                <div className="adhkarEntryHead">
                  <span className="adhkarEntryNo">{index + 1}</span>
                  {entry.type !== 0 && <span className="adhkarEntryOnly">{time === "morning" ? "Morning only" : "Evening only"}</span>}
                  <span className="adhkarEntryTimes">{entry.count === 1 ? "Once" : `${entry.count} times`}</span>
                </div>
                <p className="adhkarArabic" dir="rtl" lang="ar">{entry.arabic}</p>
                {view.transliteration && <p className="adhkarTranslit" lang={bn ? "bn" : "en"}>{bn ? bn.transliteration : entry.transliteration}</p>}
                {view.meaning && <p className="adhkarMeaning" lang={bn ? "bn" : "en"}>{bn ? bn.meaning : entry.translation}</p>}
                {(entry.virtue || entry.source) && (
                  <details className="adhkarMore">
                    <summary>Virtue &amp; source</summary>
                    {entry.virtue && <p>{entry.virtue}</p>}
                    {entry.source && <p className="adhkarSource">{entry.source}</p>}
                  </details>
                )}
                <div className="adhkarEntryFoot">
                  {entry.audio && <audio controls preload="none" src={entry.audio} aria-label="Listen" />}
                  <button type="button" className={`adhkarCountButton${done ? " done" : ""}`} onClick={() => count(entry)} aria-label={done ? "Done. Tap to start again" : `${now} left. Tap to count`}>
                    {done ? "Done ✓" : entry.count === 1 ? "Mark read" : <><strong>{now}</strong> left · tap</>}
                  </button>
                </div>
              </article>
            );
          })}
          {entries && (
            <p className="adhkarCredit">
              Arabic text, English translation and audio links from <a href={SOURCE_URL} target="_blank" rel="noreferrer">Morning-And-Evening-Adhkar-DB</a> (MIT licence; Hisnul Muslim). Bangla transliteration and meaning: unreviewed draft.
            </p>
          )}
        </div>

        <footer className="tafsirFoot adhkarReaderFoot">
          <small>{doneCount === list.length && list.length ? "All done — may Allah accept it." : "Tap each dua's button as you finish it"}</small>
          <button type="button" onClick={finishAll} disabled={!list.length}>Mark all done</button>
        </footer>
      </aside>
    </>
  );
}
