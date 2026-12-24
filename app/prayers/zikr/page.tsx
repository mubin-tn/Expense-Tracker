"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Modal, { CloseOnBack, stopPropagation, useBodyScrollLock } from "../../components/Modal";
import Spinner from "../../components/Spinner";
import AdhkarReader from "./AdhkarReader";
import MonthView from "./MonthView";
import { BookGlyph } from "../../components/StatTile";
import { getLocalDateString } from "../../lib/utils";
import {
  ADHKAR_ITEMS, ADHKAR_KEYS, adhkarComplete, counterFor, lastDays, shiftDay, streak, sumDays, totalsByDay,
  type AdhkarDay, type AdhkarTime, type Dhikr, type DhikrCount,
} from "../../lib/zikr";

/** How far back the page loads counts (covers the month and a long streak). */
const HISTORY_DAYS = 120;
const ACTIVE_KEY = "zikr.active";
const TAB_KEY = "zikr.tab";
const PREFS_KEY = "zikr.prefs";
const RING = 2 * Math.PI * 88;

type Tab = "counter" | "adhkar" | "progress";
const TABS: [Tab, string][] = [["counter", "Counter"], ["adhkar", "Adhkar"], ["progress", "Progress"]];
type Prefs = { vibrate: boolean; autoNext: boolean };

/** Rough times of day: morning adhkar after Fajr until noon, evening adhkar from Asr until night. */
const adhkarNow = (hour: number): AdhkarTime | null => (hour >= 4 && hour < 12 ? "morning" : hour >= 15 && hour < 23 ? "evening" : null);
const greeting = (hour: number) => (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");

type View = "month" | "zikr" | "week";
const VIEWS: [View, string][] = [["month", "Calendar"], ["week", "Last 7 days"], ["zikr", "Each zikr"]];
const VIEW_KEY = "zikr.view";
const VIEW_NOTES: Record<View, string> = {
  month: "Darker days mean more zikr · tap a day for details",
  zikr: "Totals, rounds and days for each zikr in the month",
  week: "All zikr per day",
};

const shortDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" });
const longDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const number = (value: number) => value.toLocaleString("en-US");
const buzz = (pattern: number | number[]) => {
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
};
const readLocal = <T,>(key: string, fallback: T): T => {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) ?? "{}") }; } catch { return fallback; }
};

export default function ZikrPage() {
  const today = getLocalDateString();
  const [dhikrs, setDhikrs] = useState<Dhikr[]>([]);
  const [counts, setCounts] = useState<DhikrCount[]>([]);
  const [adhkar, setAdhkar] = useState<AdhkarDay[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [activeId, setActiveId] = useState<number | null>(null);
  const [view, setViewState] = useState<View>("month");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [adhkarDate, setAdhkarDate] = useState(today);
  const [showManage, setShowManage] = useState(false);
  const [reader, setReader] = useState<{ time: AdhkarTime; order: number | null } | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [roundFlash, setRoundFlash] = useState(0);
  const [tab, setTabState] = useState<Tab>("counter");
  const [focus, setFocus] = useState(false);
  const [prefs, setPrefsState] = useState<Prefs>({ vibrate: true, autoNext: false });
  const [hour, setHour] = useState(12);
  const [openAdhkar, setOpenAdhkar] = useState<AdhkarTime | null>(null);

  // Remembered between visits: the open tab, the dashboard view and the counter options.
  useEffect(() => {
    const savedView = localStorage.getItem(VIEW_KEY) as View | null;
    if (savedView && VIEWS.some(([value]) => value === savedView)) setViewState(savedView);
    const saved = localStorage.getItem(TAB_KEY);
    if (saved === "counter" || saved === "adhkar" || saved === "progress") setTabState(saved);
    setPrefsState(readLocal(PREFS_KEY, { vibrate: true, autoNext: false }));
    setHour(new Date().getHours());
  }, []);
  function setTab(next: Tab) {
    setTabState(next);
    localStorage.setItem(TAB_KEY, next);
  }
  function setPrefs(next: Partial<Prefs>) {
    const merged = { ...prefs, ...next };
    setPrefsState(merged);
    localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
  }

  // ---- Load
  const load = useCallback(() => {
    setLoadState("loading");
    fetch(`/api/zikr?from=${shiftDay(getLocalDateString(), -(HISTORY_DAYS - 1))}`)
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => {
        setDhikrs(data.dhikrs);
        setCounts(data.counts);
        setAdhkar(data.adhkar);
        setLoadState("ready");
        const saved = Number(localStorage.getItem(ACTIVE_KEY));
        const usable = (data.dhikrs as Dhikr[]).filter((item) => !item.archived);
        setActiveId(usable.some((item) => item.id === saved) ? saved : usable[0]?.id ?? null);
      })
      .catch(() => setLoadState("error"));
  }, []);
  useEffect(load, [load]);

  const activeDhikrs = useMemo(() => dhikrs.filter((item) => !item.archived), [dhikrs]);
  const active = activeDhikrs.find((item) => item.id === activeId) ?? null;
  /** The zikr `step` places from the active one, wrapping round (after the last comes the first again). */
  const neighbour = (step: number) => {
    if (!active || activeDhikrs.length < 2) return null;
    const index = activeDhikrs.findIndex((item) => item.id === active.id);
    return activeDhikrs[(index + step + activeDhikrs.length) % activeDhikrs.length];
  };
  const countOf = (dhikrId: number, day: string) => counts.find((row) => row.dhikrId === dhikrId && row.date === day)?.count ?? 0;

  // Keep the chosen chip in view (auto-next can move past the visible ones).
  const chipsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    chipsRef.current?.querySelector<HTMLElement>(".zikrChip.active")?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [activeId]);

  function setView(next: View) {
    setViewState(next);
    localStorage.setItem(VIEW_KEY, next);
  }

  function choose(id: number) {
    setActiveId(id);
    localStorage.setItem(ACTIVE_KEY, String(id));
  }

  // ---- Taps: shown at once, sent to the server in small batches.
  const pending = useRef(new Map<string, number>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback((keepalive = false) => {
    clearTimeout(timer.current);
    const batch = [...pending.current];
    pending.current.clear();
    for (const [key, delta] of batch) {
      if (!delta) continue;
      const [dhikrId, date] = key.split("|");
      fetch("/api/zikr/count", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dhikrId: Number(dhikrId), date, delta }),
        keepalive,
      })
        .then((response) => {
          if (!response.ok) throw new Error();
          setSaveError(false);
        })
        .catch(() => {
          // Keep the taps and try again shortly.
          pending.current.set(key, (pending.current.get(key) ?? 0) + delta);
          setSaveError(true);
          timer.current = setTimeout(() => flush(), 4000);
        });
    }
  }, []);

  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && flush(true);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      flush(true);
    };
  }, [flush]);

  /** Adds read repeats to a zikr's count on a day (from the adhkar reader). */
  function addCount(dhikrId: number, date: string, read: number) {
    if (read <= 0) return;
    setCounts((current) => {
      const before = current.find((row) => row.dhikrId === dhikrId && row.date === date)?.count ?? 0;
      const rest = current.filter((row) => !(row.dhikrId === dhikrId && row.date === date));
      return [...rest, { dhikrId, date, count: before + read }];
    });
    const key = `${dhikrId}|${date}`;
    pending.current.set(key, (pending.current.get(key) ?? 0) + read);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush(), 800);
  }

  function tap(delta: number) {
    if (!active) return;
    const before = countOf(active.id, today);
    // A jump (+10) stops at the end of the current round: 91 → 100, 32 → 33, never past it.
    const roundEnd = (Math.floor(before / active.target) + 1) * active.target;
    const after = Math.max(0, Math.min(before + delta, delta > 1 ? roundEnd : Infinity));
    if (after === before) return;
    setCounts((current) => {
      const rest = current.filter((row) => !(row.dhikrId === active.id && row.date === today));
      return [...rest, { dhikrId: active.id, date: today, count: after }];
    });
    const key = `${active.id}|${today}`;
    pending.current.set(key, (pending.current.get(key) ?? 0) + (after - before));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush(), 800);
    const roundDone = delta > 0 && Math.floor(after / active.target) > Math.floor(before / active.target);
    if (roundDone) {
      if (prefs.vibrate) buzz([60, 80, 60]);
      setRoundFlash((value) => value + 1);
      // Tasbih after salah: 33 SubhanAllah → 33 Alhamdulillah → 34 Allahu Akbar.
      if (prefs.autoNext) {
        // After the last one, start round two from the first.
        const next = neighbour(1);
        if (next) setTimeout(() => choose(next.id), 700);
      }
    } else if (delta > 0 && prefs.vibrate) {
      buzz(12);
    }
  }

  // ---- Adhkar
  const adhkarFor = (day: string) => adhkar.find((row) => row.date === day);
  async function saveAdhkar(time: AdhkarTime, keys: string[]) {
    const day = adhkarDate;
    const previous = adhkarFor(day);
    const next = { date: day, morning: previous?.morning ?? [], evening: previous?.evening ?? [], [time]: keys };
    setAdhkar((current) => [...current.filter((row) => row.date !== day), next]);
    try {
      const response = await fetch("/api/zikr/adhkar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: day, [time]: keys }),
      });
      if (!response.ok) throw new Error();
      setSaveError(false);
    } catch {
      setAdhkar((current) => [...current.filter((row) => row.date !== day), ...(previous ? [previous] : [])]);
      setSaveError(true);
    }
  }

  function readNow(time: AdhkarTime) {
    setAdhkarDate(today);
    setReader({ time, order: null });
  }

  // ---- Dashboard numbers
  const totals = useMemo(() => totalsByDay(counts), [counts]);
  const week = useMemo(() => lastDays(today, 7), [today]);
  const zikrStreak = useMemo(() => streak(new Set([...totals].filter(([, value]) => value > 0).map(([day]) => day)), today), [totals, today]);
  const adhkarStreak = useMemo(
    () => streak(new Set(adhkar.filter((row) => adhkarComplete(row.morning) && adhkarComplete(row.evening)).map((row) => row.date)), today),
    [adhkar, today]
  );

  const todayAdhkar = { morning: adhkarComplete(adhkarFor(today)?.morning), evening: adhkarComplete(adhkarFor(today)?.evening) };
  const nowTime = adhkarNow(hour);
  /** The adhkar due right now and not finished yet. */
  const dueTime = nowTime && !todayAdhkar[nowTime] ? nowTime : null;

  /** The adhkar to open first: the one coming up today, or the first unfinished one on another day. */
  const nextAdhkar: AdhkarTime = adhkarDate === today
    ? (hour >= 12 && hour < 23 ? "evening" : "morning")
    : (!adhkarComplete(adhkarFor(adhkarDate)?.morning) || adhkarComplete(adhkarFor(adhkarDate)?.evening) ? "morning" : "evening");
  useEffect(() => {
    setOpenAdhkar(nextAdhkar);
    // Only when the day (or the hour, on first load) changes — not on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adhkarDate, hour]);

  const viewDays = week;
  const perDhikr = useMemo(() => {
    const days = new Set(viewDays);
    return dhikrs
      .map((item) => ({ ...item, total: counts.filter((row) => row.dhikrId === item.id && days.has(row.date)).reduce((sum, row) => sum + row.count, 0) }))
      .filter((item) => item.total > 0)
      .sort((a, b) => b.total - a.total);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dhikrs, counts, view, today]);
  const maxDay = Math.max(1, ...viewDays.map((day) => totals.get(day) ?? 0));
  const maxDhikr = Math.max(1, ...perDhikr.map((item) => item.total));

  // ---- Counter numbers
  const todayCount = active ? countOf(active.id, today) : 0;
  const rounds = active ? Math.floor(todayCount / active.target) : 0;
  const inRound = active ? todayCount % active.target : 0;
  const ringFull = todayCount > 0 && inRound === 0;
  const ringShare = active ? (ringFull ? 1 : inRound / active.target) : 0;
  // The jump button adds 10, or just what's left of the round when that's fewer.
  const jump = active ? Math.min(10, active.target - inRound) : 10;

  if (loadState !== "ready") {
    return (
      <section className="panel bsTablePanel zikrPanel zikrLoading">
        {loadState === "loading" ? <p><Spinner /> Loading zikr…</p> : <p>Couldn&apos;t load zikr. <button type="button" className="secondaryButton" onClick={load}>Try again</button></p>}
      </section>
    );
  }

  return (
    <>
      <section className="zikrHero">
        <div className="zikrHeroTop">
          <div>
            <small>{greeting(hour)} · {longDay(today)}</small>
            <h2>Zikr &amp; adhkar</h2>
          </div>
          <div className="zikrHeroStats">
            <span><strong>{number(totals.get(today) ?? 0)}</strong>today</span>
            <span><strong>{zikrStreak}</strong>{zikrStreak === 1 ? "day" : "days"} streak</span>
            <span className={todayAdhkar.morning ? "ok" : ""}><strong>{todayAdhkar.morning ? "✓" : "–"}</strong>morning</span>
            <span className={todayAdhkar.evening ? "ok" : ""}><strong>{todayAdhkar.evening ? "✓" : "–"}</strong>evening</span>
          </div>
        </div>
        <div className="zikrTabs" role="tablist" aria-label="Zikr sections">
          {TABS.map(([value, label]) => (
            <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? "active" : ""} onClick={() => setTab(value)}>
              {label}
              {value === "adhkar" && dueTime && <i className="zikrTabDot" aria-label="due now" />}
            </button>
          ))}
        </div>
      </section>

      {saveError && <p className="formError zikrSaveError" role="alert">Couldn&apos;t save just now — your taps are kept and will be sent again.</p>}

      {tab === "counter" && dueTime && (
        <div className={`zikrNudge ${dueTime}`}>
          <div>
            <strong>{dueTime === "morning" ? "Time for the morning adhkar" : "Time for the evening adhkar"}</strong>
            <small>{(adhkarFor(today)?.[dueTime].length ?? 0)} of {ADHKAR_KEYS.length} done today</small>
          </div>
          <button type="button" onClick={() => readNow(dueTime)}><BookGlyph /> Read now</button>
        </div>
      )}

      {tab === "counter" && (
      <section className="panel bsTablePanel zikrPanel">
        <div className="zikrHead">
          <div>
            <h2>Tap counter</h2>
            <p>Tap the circle · it vibrates at the end of each round</p>
          </div>
          <button type="button" className="zikrManageButton" onClick={() => setShowManage(true)}>Manage zikr</button>
        </div>

        <div className="zikrChips" role="tablist" aria-label="Zikr" ref={chipsRef}>
          {activeDhikrs.map((item) => (
            <button key={item.id} type="button" role="tab" aria-selected={item.id === activeId} className={item.id === activeId ? "zikrChip active" : "zikrChip"} onClick={() => choose(item.id)}>
              {item.id === activeId && <i aria-hidden="true">✓</i>}
              {item.name}
              <span>{number(countOf(item.id, today))}</span>
            </button>
          ))}
          {!activeDhikrs.length && <p className="zikrEmpty">No zikr yet — add one with Manage zikr.</p>}
        </div>

        {active && (
          <div className="zikrCounter">
            <div className="zikrNow" key={active.id}>
              <small>Now reciting{activeDhikrs.length > 1 ? ` · ${activeDhikrs.findIndex((item) => item.id === active.id) + 1} of ${activeDhikrs.length}` : ""}</small>
              <strong>{active.name}</strong>
            </div>
            {active.arabic && <p className="zikrArabic quranArabic" dir="rtl">{active.arabic}</p>}
            <button type="button" className={`zikrTap${ringFull ? " full" : ""}`} onClick={() => tap(1)} aria-label={`Count ${active.name}. ${todayCount} today`}>
              <svg viewBox="0 0 200 200" aria-hidden="true">
                <circle className="zikrRingTrack" cx="100" cy="100" r="88" />
                <circle className="zikrRingFill" cx="100" cy="100" r="88" strokeDasharray={RING} strokeDashoffset={RING * (1 - ringShare)} />
              </svg>
              <span className="zikrTapText">
                <strong key={roundFlash} className={roundFlash ? "zikrPop" : undefined}>{ringFull ? active.target : inRound}</strong>
                <small>of {active.target}</small>
              </span>
            </button>
            <div className="zikrCounterMeta">
              <span><strong>{number(todayCount)}</strong> today</span>
              <span><strong>{rounds}</strong> {rounds === 1 ? "round" : "rounds"} done</span>
            </div>
            <div className="zikrCounterActions">
              <button type="button" className="secondaryButton" onClick={() => tap(-1)} disabled={!todayCount}>Undo −1</button>
              <button type="button" className="secondaryButton" onClick={() => tap(jump)} title={jump < 10 ? `${jump} left to finish this round` : undefined}>+{jump}</button>
              <button type="button" className="zikrFocusButton" onClick={() => setFocus(true)}>⛶ Focus mode</button>
            </div>
            <div className="zikrOptions">
              <button type="button" className={prefs.autoNext ? "quranChip on" : "quranChip"} aria-pressed={prefs.autoNext} onClick={() => setPrefs({ autoNext: !prefs.autoNext })} title="After a round, move to the next zikr (33 · 33 · 34 tasbih)">
                <span className="quranChipDot" aria-hidden="true" />Auto-next after a round
              </button>
              <button type="button" className={prefs.vibrate ? "quranChip on" : "quranChip"} aria-pressed={prefs.vibrate} onClick={() => setPrefs({ vibrate: !prefs.vibrate })}>
                <span className="quranChipDot" aria-hidden="true" />Vibrate
              </button>
            </div>
          </div>
        )}
      </section>
      )}

      {/* ---- Progress */}
      {tab === "progress" && (
      <>
      <section className="panel bsTablePanel zikrPanel">
        <div className="zikrHead">
          <div>
            <h2>Dashboard</h2>
            <p>{view === "week" ? `${VIEW_NOTES.week} · ${number(sumDays(totals, week))} in total` : VIEW_NOTES[view]}</p>
          </div>
          <div className="zikrViews" role="tablist" aria-label="Period">
            {VIEWS.map(([value, label]) => (
              <button key={value} type="button" role="tab" aria-selected={view === value} className={view === value ? "active" : ""} onClick={() => setView(value)}>{label}</button>
            ))}
          </div>
        </div>

        {view !== "week" && (
          <MonthView mode={view === "month" ? "calendar" : "zikr"} month={month} onMonth={setMonth} today={today} earliest={shiftDay(today, -(HISTORY_DAYS - 1))} dhikrs={dhikrs} counts={counts} adhkar={adhkar} />
        )}

        {view === "week" && (
          <div className={`zikrBars ${view}`}>
            {viewDays.map((day) => {
              const value = totals.get(day) ?? 0;
              return (
                <div key={day} className={`zikrBar${day === today ? " isToday" : ""}`} title={`${longDay(day)}: ${number(value)}`}>
                  <small className="zikrBarValue">{value ? number(value) : ""}</small>
                  <span style={{ height: `${(value / maxDay) * 100}%` }} />
                  <small>{shortDay(day)}</small>
                </div>
              );
            })}
          </div>
        )}

        {view === "week" && <ul className="zikrTotals">
          {perDhikr.map((item) => (
            <li key={item.id}>
              <span className="zikrTotalName">{item.name}{item.archived && <em> (removed)</em>}</span>
              <span className="zikrTotalBar"><span style={{ width: `${(item.total / maxDhikr) * 100}%` }} /></span>
              <strong>{number(item.total)}</strong>
            </li>
          ))}
          {!perDhikr.length && <li className="zikrEmpty">Nothing counted in this period yet.</li>}
        </ul>}
      </section>
      </>
      )}

      {/* ---- Morning and evening adhkar */}
      {tab === "adhkar" && (
      <section className="panel bsTablePanel zikrPanel">
        <div className="zikrHead">
          <div>
            <h2>Morning &amp; evening adhkar</h2>
            <p>{longDay(adhkarDate)} · both done {adhkarStreak} {adhkarStreak === 1 ? "day" : "days"} in a row</p>
          </div>
          <div className="prayerDateNav">
            <button type="button" onClick={() => setAdhkarDate((day) => shiftDay(day, -1))} aria-label="Previous day">‹</button>
            <input type="date" value={adhkarDate} max={today} onChange={(e) => e.target.value && setAdhkarDate(e.target.value)} aria-label="Adhkar date" />
            <button type="button" onClick={() => setAdhkarDate((day) => shiftDay(day, 1))} disabled={adhkarDate >= today} aria-label="Next day">›</button>
          </div>
        </div>

        <div className="prayerWeek adhkarWeek" role="list" aria-label="Last 7 days">
          {lastDays(adhkarDate >= shiftDay(today, -3) ? today : shiftDay(adhkarDate, 3), 7).map((day) => {
            const row = adhkarFor(day);
            return (
              <button key={day} type="button" role="listitem" className={`prayerWeekDay${day === adhkarDate ? " selected" : ""}${day === today ? " isToday" : ""}`} onClick={() => setAdhkarDate(day)}>
                <small>{shortDay(day)}</small>
                <strong>{Number(day.slice(8))}</strong>
                <span className="prayerWeekDots">
                  <i className={adhkarComplete(row?.morning) ? "adhkarDone" : row?.morning.length ? "adhkarPart" : "prayer-empty"} title="Morning" />
                  <i className={adhkarComplete(row?.evening) ? "adhkarDone evening" : row?.evening.length ? "adhkarPart" : "prayer-empty"} title="Evening" />
                </span>
              </button>
            );
          })}
        </div>

        <div className="adhkarGrid">
          {(["morning", "evening"] as const).map((time) => {
            const ticked = adhkarFor(adhkarDate)?.[time] ?? [];
            const done = ticked.length === ADHKAR_KEYS.length;
            const open = openAdhkar === time;
            const isNext = time === nextAdhkar && !done;
            return (
              <div key={time} className={`adhkarCard ${time}${done ? " done" : ""}${open ? " open" : ""}`}>
                <button
                  type="button"
                  className="adhkarCardHead"
                  aria-expanded={open}
                  aria-controls={`adhkar-${time}`}
                  onClick={() => setOpenAdhkar(open ? null : time)}
                >
                  <span className="adhkarCardIcon" aria-hidden="true">{time === "morning" ? "☀" : "☾"}</span>
                  <span className="adhkarCardTitle">
                    <strong>
                      {time === "morning" ? "Morning adhkar" : "Evening adhkar"}
                      {isNext && <span className="prayerTag next">{adhkarDate === today ? "Next" : "To do"}</span>}
                    </strong>
                    <small>{time === "morning" ? "After Fajr, before sunrise" : "After Asr, before Maghrib"}</small>
                    <span className="adhkarProgress"><span style={{ width: `${(ticked.length / ADHKAR_KEYS.length) * 100}%` }} /></span>
                  </span>
                  <span className="adhkarCount">{done ? "Done ✓" : `${ticked.length} / ${ADHKAR_KEYS.length}`}</span>
                  <span className="adhkarChevron" aria-hidden="true">›</span>
                </button>
                {open && (
                <div className="adhkarCardBody" id={`adhkar-${time}`}>
                <ul>
                  {ADHKAR_ITEMS.map((item) => {
                    const checked = ticked.includes(item.key);
                    return (
                      <li key={item.key} className="adhkarRow">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          className={checked ? "adhkarItem checked" : "adhkarItem"}
                          onClick={() => saveAdhkar(time, checked ? ticked.filter((key) => key !== item.key) : [...ticked, item.key])}
                        >
                          <span className="adhkarTick" aria-hidden="true">{checked ? "✓" : ""}</span>
                          <span className="adhkarName">{item.name}</span>
                          <span className="adhkarTimes">×{item.times}</span>
                        </button>
                        <button type="button" className="adhkarRead" onClick={() => setReader({ time, order: item.orders[0] })} aria-label={`Read ${item.name}`} title="Read the dua">
                          <BookGlyph />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="adhkarActions">
                  <button type="button" className="adhkarReadAll" onClick={() => setReader({ time, order: null })}>
                    <BookGlyph /> Read {time} duas
                  </button>
                  <button type="button" className="secondaryButton" onClick={() => saveAdhkar(time, done ? [] : ADHKAR_KEYS)}>
                    {done ? "Clear all" : "Tick all"}
                  </button>
                </div>
                </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      )}

      {focus && active && (
        <FocusMode
          dhikr={active}
          count={todayCount}
          flash={roundFlash}
          prev={neighbour(-1)}
          next={neighbour(1)}
          autoNext={prefs.autoNext}
          onAutoNext={() => setPrefs({ autoNext: !prefs.autoNext })}
          onChoose={choose}
          onTap={() => tap(1)}
          onUndo={() => tap(-1)}
          onClose={() => setFocus(false)}
        />
      )}

      {reader && (
        <AdhkarReader
          time={reader.time}
          day={adhkarDate}
          focusOrder={reader.order}
          ticked={adhkarFor(adhkarDate)?.[reader.time] ?? []}
          onTick={(keys) => saveAdhkar(reader.time, keys)}
          onCount={(order, read) => {
            const dhikr = counterFor(order, dhikrs);
            if (dhikr) addCount(dhikr.id, adhkarDate, read);
          }}
          onClose={() => setReader(null)}
        />
      )}

      {showManage && (
        <ManageZikr
          dhikrs={activeDhikrs}
          onAdded={(item) => { setDhikrs((current) => [...current, item]); choose(item.id); }}
          onRemoved={(id) => {
            setDhikrs((current) => current.map((item) => (item.id === id ? { ...item, archived: true } : item)));
            if (id === activeId) setActiveId(activeDhikrs.find((item) => item.id !== id)?.id ?? null);
          }}
          onClose={() => setShowManage(false)}
        />
      )}
    </>
  );
}

/** Add a zikr (name, optional Arabic, round size) or remove one; past counts are kept. */
function ManageZikr({ dhikrs, onAdded, onRemoved, onClose }: {
  dhikrs: Dhikr[];
  onAdded: (item: Dhikr) => void;
  onRemoved: (id: number) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [arabic, setArabic] = useState("");
  const [target, setTarget] = useState("33");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function add(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/zikr/dhikrs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, arabic, target: Number(target) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      onAdded(result);
      setName("");
      setArabic("");
    } catch (reason) {
      setError(reason instanceof Error && reason.message ? reason.message : "Could not add. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: Dhikr) {
    if (!window.confirm(`Remove "${item.name}" from the counter? Its past counts stay in the dashboard.`)) return;
    const response = await fetch(`/api/zikr/dhikrs?id=${item.id}`, { method: "DELETE" });
    if (response.ok) onRemoved(item.id);
    else setError("Could not remove. Please try again.");
  }

  return (
    <Modal onClose={onClose}>
      <form className="transactionForm zikrManage" onSubmit={add} onMouseDown={stopPropagation}>
        <div className="formHead">
          <h2>Manage zikr</h2>
          <button type="button" onClick={onClose} aria-label="Close">×</button>
        </div>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Subhanallahil Azim" required maxLength={80} />
        </label>
        <label>
          Arabic (optional)
          <input value={arabic} onChange={(e) => setArabic(e.target.value)} dir="rtl" maxLength={200} />
        </label>
        <label>
          Taps per round
          <span className="zikrTargetRow">
            <input type="number" inputMode="numeric" min={1} max={100000} value={target} onChange={(e) => setTarget(e.target.value)} required />
            {[33, 100, 1000].map((value) => (
              <button key={value} type="button" className={Number(target) === value ? "quranChip on" : "quranChip"} onClick={() => setTarget(String(value))}>{value}</button>
            ))}
          </span>
        </label>
        {error && <p className="formError">{error}</p>}
        <button type="submit" className="primary submit" disabled={saving} aria-busy={saving}>{saving && <Spinner />}Add zikr</button>

        <div className="existingPeople">
          <h3>On the counter</h3>
          <ul>
            {dhikrs.map((item) => (
              <li key={item.id}>
                <span className="manageItemName">{item.name} <small>· {item.target}</small></span>
                <button type="button" className="delete" onClick={() => remove(item)} aria-label={`Remove ${item.name}`} title="Remove">×</button>
              </li>
            ))}
          </ul>
        </div>
      </form>
    </Modal>
  );
}

/**
 * A calm full-screen counter: tap anywhere to count. The screen is kept awake
 * while it is open (where the browser allows it).
 */
function FocusMode({ dhikr, count, flash, prev, next, autoNext, onAutoNext, onChoose, onTap, onUndo, onClose }: {
  dhikr: Dhikr;
  count: number;
  flash: number;
  /** The zikr before and after this one on the counter (null at the ends). */
  prev: Dhikr | null;
  next: Dhikr | null;
  autoNext: boolean;
  onAutoNext: () => void;
  onChoose: (id: number) => void;
  onTap: () => void;
  onUndo: () => void;
  onClose: () => void;
}) {
  useBodyScrollLock();
  // Latest handlers, so the effect below runs once (not on every tap).
  const handlers = useRef({ onTap, onClose });
  handlers.current = { onTap, onClose };
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((value) => { lock = value; }).catch(() => {});
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") handlers.current.onClose();
      if (event.key === " " || event.key === "Enter") { event.preventDefault(); handlers.current.onTap(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      lock?.release().catch(() => {});
    };
  }, []);

  const inRound = count % dhikr.target;
  const full = count > 0 && inRound === 0;
  const share = full ? 1 : inRound / dhikr.target;
  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();

  // "Round complete" banner for a moment after each round (and who comes next).
  const [banner, setBanner] = useState<string | null>(null);
  const firstFlash = useRef(flash);
  useEffect(() => {
    if (flash === firstFlash.current) return;
    setBanner(autoNext && next ? `Next: ${next.name}` : "");
    const timer = setTimeout(() => setBanner(null), 1600);
    return () => clearTimeout(timer);
    // Only when a round completes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flash]);

  return (
    <div className="zikrFocus" onPointerDown={(event) => { if (event.button === 0) onTap(); }} role="button" aria-label={`Count ${dhikr.name}`} tabIndex={-1}>
      <CloseOnBack onClose={onClose} />
      <div className="zikrFocusTop" onPointerDown={stop}>
        <div className="zikrFocusSwitch">
          <button type="button" onClick={() => prev && onChoose(prev.id)} disabled={!prev} aria-label={prev ? `Previous: ${prev.name}` : "No previous zikr"}>‹</button>
          <span>{dhikr.name}</span>
          <button type="button" onClick={() => next && onChoose(next.id)} disabled={!next} aria-label={next ? `Next: ${next.name}` : "No next zikr"}>›</button>
        </div>
        <button type="button" className="zikrFocusClose" onClick={onClose} aria-label="Close focus mode">✕</button>
      </div>
      {banner !== null && (
        <div className="zikrFocusBanner" role="status">
          <strong>Round complete ✓</strong>
          {banner && <span>{banner}</span>}
        </div>
      )}
      {dhikr.arabic && <p className="zikrFocusArabic" dir="rtl" lang="ar">{dhikr.arabic}</p>}
      <div className={`zikrFocusRing${full ? " full" : ""}`}>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle className="zikrRingTrack" cx="100" cy="100" r="88" />
          <circle className="zikrRingFill" cx="100" cy="100" r="88" strokeDasharray={RING} strokeDashoffset={RING * (1 - share)} />
        </svg>
        <span>
          <strong key={flash} className={flash ? "zikrPop" : undefined}>{full ? dhikr.target : inRound}</strong>
          <small>of {dhikr.target} · round {Math.floor(count / dhikr.target) + (full ? 0 : 1)}</small>
        </span>
      </div>
      <p className="zikrFocusHint">Tap anywhere · {number(count)} today</p>
      <div className="zikrFocusBottom" onPointerDown={stop}>
        <button type="button" onClick={onUndo} disabled={!count}>Undo −1</button>
        <button type="button" className={autoNext ? "on" : ""} aria-pressed={autoNext} onClick={onAutoNext} title="After a round, move to the next zikr">
          Auto-next {autoNext ? "on" : "off"}
        </button>
      </div>
    </div>
  );
}
