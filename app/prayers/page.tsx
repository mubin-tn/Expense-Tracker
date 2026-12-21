"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import TimeBar from "./TimeBar";
import FastingCard from "./FastingCard";
import { DEFAULT_HIJRI_OFFSET, useHijriCalendar } from "./useHijriCalendar";
import { FAST_LABELS, fastInfo, hijriLabel } from "../lib/fasting";
import Modal, { stopPropagation } from "../components/Modal";
import Pagination, { usePagedRows } from "../components/Pagination";
import type { KahfStatus, PrayerKey, PrayerPeriod, PrayerRecord, PrayerStatus, RecitationKey } from "../lib/types";
import { getLocalDateString, PAGE_SIZES } from "../lib/utils";
import { clock, dayPlan, formatLeft, nowIn, spanProgress, toMinutes, type Restricted } from "../lib/prayerTimes";
import { EditIcon, HistoryIcon } from "../components/Icons";
import { BookGlyph, CalendarGlyph, ChartGlyph, CrossGlyph, MosqueGlyph, PeopleGlyph, StatSummary, StatTile } from "../components/StatTile";

const prayers: [PrayerKey, string][] = [
  ["fajr", "Fajr"],
  ["dhuhr", "Dhuhr"],
  ["asr", "Asr"],
  ["maghrib", "Maghrib"],
  ["isha", "Isha"],
];

// [status, label, css class, score]
const statusOptions: [PrayerStatus, string, string, string][] = [
  ["mosque", "Mosjid", "prayer-mosque", "-5"],
  ["jamat", "Jamat", "prayer-jamat", "-2"],
  ["alone", "Alone", "prayer-alone", "-3"],
  ["kaja", "Kaja", "prayer-kaja", "-4"],
  ["no", "No", "prayer-no", "-5"],
  ["na", "N/A", "prayer-na", "N/A"],
];

const statusLabels: Record<PrayerStatus | "", string> = {
  mosque: "Mosjid",
  jamat: "Jamat",
  alone: "Alone",
  kaja: "Kaja",
  no: "No",
  na: "N/A",
  "": "—",
};

// Quran recitation: several surahs can be ticked; "No" and "N/A" stand alone.
const recitationOptions: [RecitationKey, string, string][] = [
  ["yasin", "Ya-Sin", "recite-done"],
  ["rahman", "Ar-Rahman", "recite-done"],
  ["waqiah", "Al-Waqi'ah", "recite-done"],
  ["mulk", "Mulk", "recite-done"],
  ["others", "Others", "recite-done"],
  ["no", "No", "prayer-no"],
  ["na", "N/A", "prayer-na"],
];
const recitationLabels = Object.fromEntries(recitationOptions.map(([key, label]) => [key, label])) as Record<RecitationKey, string>;

/** Friday: Dhuhr is Jummah, and an Al-Kahf row is shown (it is Sunnah to recite it on Friday). */
const kahfOptions: [KahfStatus, string, string][] = [["yes", "Yes", "recite-done"], ["no", "No", "prayer-no"]];
const isFriday = (day: string) => new Date(`${day}T12:00:00`).getDay() === 5;
const prayerLabel = (key: PrayerKey, label: string, day: string) => key === "dhuhr" && isFriday(day) ? "Jummah" : label;

const isNoneOption = (key: RecitationKey) => key === "no" || key === "na";

/**
 * "No" / "N/A" can't be combined with anything: once one is ticked every other
 * box is disabled, and once any surah is ticked "No" and "N/A" are disabled.
 * Untick to choose differently.
 */
function recitationLocked(current: RecitationKey[], key: RecitationKey) {
  if (current.includes(key) || current.length === 0) return false;
  if (current.some(isNoneOption)) return true; // No or N/A chosen: lock everything else
  return isNoneOption(key); // a surah chosen: lock No and N/A
}

function toggleRecitation(current: RecitationKey[], key: RecitationKey, checked: boolean): RecitationKey[] {
  if (!checked) return current.filter((item) => item !== key);
  if (recitationLocked(current, key)) return current;
  return [...current, key];
}

const prayerPeriodOptions: { value: PrayerPeriod; label: string }[] = [
  { value: "last40", label: "Last 40 days" },
  { value: "currentMonth", label: "Current month" },
  { value: "lastMonth", label: "Last month" },
  { value: "lastQuarter", label: "Last quarter" },
  { value: "currentQuarter", label: "Current quarter" },
  { value: "last6Months", label: "Last 6 months" },
  { value: "lastYear", label: "Last year" },
  { value: "currentYear", label: "Current year" },
];

function prayerPeriodRange(period: PrayerPeriod) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const quarterStart = Math.floor(month / 3) * 3;
  let start = new Date();
  let end = new Date(year, month, now.getDate(), 23, 59, 59, 999);

  if (period === "last40") start.setDate(now.getDate() - 39);
  if (period === "currentMonth") start = new Date(year, month, 1);
  if (period === "lastMonth") {
    start = new Date(year, month - 1, 1);
    end = new Date(year, month, 0, 23, 59, 59, 999);
  }
  if (period === "lastQuarter") {
    start = new Date(year, quarterStart - 3, 1);
    end = new Date(year, quarterStart, 0, 23, 59, 59, 999);
  }
  if (period === "currentQuarter") start = new Date(year, quarterStart, 1);
  if (period === "last6Months") start = new Date(year, month - 5, 1);
  if (period === "lastYear") {
    start = new Date(year - 1, 0, 1);
    end = new Date(year - 1, 11, 31, 23, 59, 59, 999);
  }
  if (period === "currentYear") start = new Date(year, 0, 1);
  return { start, end };
}

const dayOf = (record: PrayerRecord) => record.date.slice(0, 10);

type HistoryFilter = "all" | "missed" | "incomplete" | "friday";
const historyFilterOptions: [HistoryFilter, string][] = [["all", "All"], ["missed", "Missed"], ["incomplete", "Not fully logged"], ["friday", "Fridays"]];
const historyTests: Record<HistoryFilter, (record: PrayerRecord) => boolean> = {
  all: () => true,
  missed: (record) => prayers.some(([key]) => record[key] === "no"),
  incomplete: (record) => prayers.some(([key]) => !record[key]),
  friday: (record) => isFriday(dayOf(record)),
};

/** "Friday, 18 December 2026" */
/** "Mon, 21 Dec": the phone header (the date box below shows the year). */
const shortDate = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const longDate = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** Moves a YYYY-MM-DD date by the given number of days. */
const shiftDate = (value: string, days: number) => {
  const [year, month, day] = value.split("-").map(Number);
  return getLocalDateString(new Date(year, month - 1, day + days));
};

const formatPrayerTime = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return time;
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" })
    .format(new Date(2000, 0, 1, hour, minute));
};

export default function PrayersPage() {
  const [selectedDate, setSelectedDate] = useState(getLocalDateString());
  const [prayerTimes, setPrayerTimes] = useState<Record<string, string> | null>(null);
  const [records, setRecords] = useState<PrayerRecord[]>([]);
  const [period, setPeriod] = useState<PrayerPeriod>("last40");
  const [saving, setSaving] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [saveState, setSaveState] = useState<"" | "saving" | "saved" | "error">("");
  const today = getLocalDateString();

  // "Saved" fades after a moment.
  useEffect(() => {
    if (saveState !== "saved") return;
    const timer = setTimeout(() => setSaveState(""), 1800);
    return () => clearTimeout(timer);
  }, [saveState]);

  useEffect(() => {
    fetch("/api/prayers")
      .then((response) => response.json())
      .then((data) => Array.isArray(data) && setRecords(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const [year, month, day] = selectedDate.split("-");
    fetch(`https://api.aladhan.com/v1/timingsByCity/${day}-${month}-${year}?city=Dhaka&country=Bangladesh&method=3`)
      .then((response) => response.json())
      .then((data) => {
        const timings = data?.data?.timings as Record<string, string> | undefined;
        if (!timings) throw new Error("Prayer times unavailable");
        setPrayerTimes(Object.fromEntries(
          ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha", "Sunrise", "Sunset"].map((name) => [name, timings[name]?.split(" ")[0] ?? ""])
        ));
      })
      .catch(() => setPrayerTimes(null));
  }, [selectedDate]);

  const selectedRecord = records.find((record) => dayOf(record) === selectedDate);

  const recitation = selectedRecord?.recitation ?? [];

  /** Saves the selected day with the given change (prayer status or recitation). */
  async function saveDay(changes: Partial<Record<PrayerKey, PrayerStatus | "">> & { recitation?: RecitationKey[]; kahf?: KahfStatus }) {
    setSaving(true);
    setSaveState("saving");
    const body = {
      date: selectedDate,
      ...Object.fromEntries(prayers.map(([key]) => [key, selectedRecord?.[key] ?? ""])),
      recitation,
      kahf: selectedRecord?.kahf ?? "",
      ...changes,
    };
    try {
      const response = await fetch("/api/prayers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const saved = await response.json();
      if (!response.ok || !saved?.id) throw new Error();
      const normalized = { ...saved, date: String(saved.date).slice(0, 10) } as PrayerRecord;
      setRecords((current) => [normalized, ...current.filter((record) => dayOf(record) !== selectedDate)]);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    } finally {
      setSaving(false);
    }
  }

  const filteredRecords = useMemo(() => {
    const { start, end } = prayerPeriodRange(period);
    return records
      .filter((record) => {
        const date = new Date(`${dayOf(record)}T12:00:00`);
        return date >= start && date <= end;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [records, period]);
  // Summary of the chosen period: every prayer of every saved day counts once.
  const stats = useMemo(() => {
    const count = { mosque: 0, jamat: 0, alone: 0, kaja: 0, no: 0, quranDays: 0 };
    for (const record of filteredRecords) {
      for (const [key] of prayers) {
        const status = record[key];
        if (status && status !== "na") count[status] += 1;
      }
      if (record.recitation?.some((key) => !isNoneOption(key)) || record.kahf === "yes") count.quranDays += 1;
    }
    const marked = count.mosque + count.jamat + count.alone + count.kaja + count.no;
    const onTime = count.mosque + count.jamat + count.alone;
    return { ...count, marked, rate: marked ? Math.round((onTime / marked) * 100) : null };
  }, [filteredRecords]);
  // Today's logged prayers, for the header.
  const dayProgress = useMemo(() => {
    const statuses = prayers.map(([key]) => selectedRecord?.[key] ?? "");
    return {
      logged: statuses.filter(Boolean).length,
      onTime: statuses.filter((status) => status === "mosque" || status === "jamat" || status === "alone").length,
    };
  }, [selectedRecord]);

  // Seven days ending at the selected day (or today when looking back less than 3 days).
  const weekDays = useMemo(() => {
    const last = [3, 2, 1].map((n) => shiftDate(selectedDate, n)).find((day) => day <= today) ?? selectedDate;
    return Array.from({ length: 7 }, (_, index) => shiftDate(last, index - 6));
  }, [selectedDate, today]);

  // The clock, in minutes after midnight, for the countdowns (today only).
  const [minuteNow, setMinuteNow] = useState(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  });
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setMinuteNow(now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60);
    };
    tick();
    const timer = setInterval(tick, 15000);
    return () => clearInterval(timer);
  }, []);
  const plan = useMemo(() => (prayerTimes ? dayPlan(prayerTimes) : null), [prayerTimes]);
  const isToday = selectedDate === today;
  /** The prayer window or restricted time we're in now (today only). */
  const timeNow = isToday && plan ? nowIn(plan, minuteNow) : null;
  const [showMakruhInfo, setShowMakruhInfo] = useState(false);

  // Bangladesh Hijri dates and sunnah fasts, for today, the selected day and the week strip.
  const hijriDays = useMemo(() => [today, selectedDate, ...weekDays], [today, selectedDate, weekDays]);
  const hijri = useHijriCalendar(hijriDays);
  const selectedHijri = hijri.byDate.get(selectedDate);
  const selectedFast = selectedHijri ? fastInfo(selectedHijri) : null;
  // The date line (date, tags, Hijri date) as big as fits on one line: shrink step by step from full size.
  const dayLineRef = useRef<HTMLDivElement>(null);
  const dayLineText = `${selectedDate}|${selectedHijri ? hijriLabel(selectedHijri.hijri) : ""}|${hijri.offset}`;
  useLayoutEffect(() => {
    const line = dayLineRef.current;
    if (!line) return;
    const fit = () => {
      let scale = 1;
      line.style.setProperty("--dayFit", "1");
      while (line.scrollWidth > line.clientWidth + 1 && scale > 0.6) {
        scale = Math.round((scale - 0.04) * 100) / 100;
        line.style.setProperty("--dayFit", String(scale));
      }
    };
    fit();
    document.fonts?.ready.then(fit);
    const observer = new ResizeObserver(fit);
    observer.observe(line);
    return () => observer.disconnect();
  }, [dayLineText]);
  /** Time left for the selected day's fast: to the end of suhoor, then to iftar. */
  const fastLeft = (() => {
    if (!selectedHijri || !selectedFast || selectedFast.forbidden || (!selectedFast.kinds.length && !selectedFast.ramadan)) return null;
    const ahead = Math.round((new Date(`${selectedDate}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86400000);
    if (ahead < 0) return null;
    const fajr = ahead * 1440 + toMinutes(selectedHijri.fajr);
    const maghrib = ahead * 1440 + toMinutes(selectedHijri.maghrib);
    const left = (minutes: number) =>
      minutes >= 1440 ? `${Math.floor(minutes / 1440)}d ${Math.floor((minutes % 1440) / 60)}h` : formatLeft(minutes);
    if (minuteNow < fajr) return { text: `Suhoor ends in ${left(fajr - minuteNow)}`, done: false };
    if (minuteNow < maghrib) return { text: `${left(maghrib - minuteNow)} to iftar`, done: false };
    return { text: "Fast complete ✓", done: true };
  })();

  // The next prayer today, highlighted.
  const nextPrayer = useMemo(() => {
    if (selectedDate !== today || !prayerTimes) return null;
    const next = prayers.find(([, label]) => {
      const [hour, minute] = (prayerTimes[label] ?? "").split(":").map(Number);
      return hour * 60 + minute > minuteNow;
    });
    return next?.[0] ?? null;
  }, [selectedDate, today, prayerTimes, minuteNow]);

  /** A restricted time, slotted between the prayers it falls between. */
  const restrictedRow = (item: Restricted) => {
    const active = timeNow?.restricted?.key === item.key;
    const startsIn = isToday ? item.start - minuteNow : -1;
    const soon = !active && startsIn > 0 && startsIn <= 60;
    const past = isToday && minuteNow >= item.end;
    const body = (
      <>
        <span className="prayerRestrictedIcon" aria-hidden="true">⛔</span>
        <div className="prayerRestrictedText">
          <strong>{item.label} · no salah</strong>
          <span>{clock(item.start)} – {clock(item.end)}</span>
        </div>
        {active && <b className="timeBarLeft">{formatLeft(item.end - minuteNow)} left</b>}
        {soon && <em>in {formatLeft(startsIn)}</em>}
      </>
    );
    if (active) {
      return (
        <TimeBar
          key={item.key}
          tone="restricted"
          className="prayerRestricted isNow"
          progress={spanProgress(item, minuteNow)}
          label={`${item.label}, no salah, ${clock(item.start)} – ${clock(item.end)}, ${formatLeft(item.end - minuteNow)} left`}
        >
          {body}
        </TimeBar>
      );
    }
    return (
      <div key={item.key} className={`prayerRestricted${soon ? " isSoon" : ""}${past ? " isPast" : ""}`} role="note">
        {body}
      </div>
    );
  };

  // History popup: quick filters over the period's days.
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const historyFilterCounts = useMemo(
    () => Object.fromEntries(historyFilterOptions.map(([value]) => [value, filteredRecords.filter(historyTests[value]).length])) as Record<HistoryFilter, number>,
    [filteredRecords]
  );
  const historyShown = useMemo(() => filteredRecords.filter(historyTests[historyFilter]), [filteredRecords, historyFilter]);
  const { pageRows: historyRows, pagination: historyPagination } = usePagedRows(historyShown, `${period}-${historyFilter}`);
  const periodLabel = prayerPeriodOptions.find((option) => option.value === period)?.label.toLowerCase() ?? "";
  const summaryCounts: [string, string, number][] = [
    ["mosque", "Mosjid", stats.mosque],
    ["jamat", "Jamat", stats.jamat],
    ["alone", "Alone", stats.alone],
    ["kaja", "Kaja", stats.kaja],
    ["no", "Missed", stats.no],
    ["quran", "Quran days", stats.quranDays],
  ];

  return (
    <>
      <StatSummary
        title="Prayers"
        chip={
          <select className="bsChipSelect" value={period} onChange={(e) => setPeriod(e.target.value as PrayerPeriod)} aria-label="Prayer summary period">
            {prayerPeriodOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        }
      >
        <StatTile tone="indigo" icon={<CalendarGlyph />} label="Days tracked" value={String(filteredRecords.length)} />
        <StatTile tone="teal" icon={<MosqueGlyph />} label="In mosque" value={String(stats.mosque)} />
        <StatTile tone="blue" icon={<PeopleGlyph />} label="With jamat" value={String(stats.jamat)} />
        <StatTile tone="red" icon={<CrossGlyph />} label="Missed" value={String(stats.no)} />
        <StatTile tone="amber" icon={<BookGlyph />} label="Quran days" value={String(stats.quranDays)} />
        <StatTile tone="net" icon={<ChartGlyph />} label="Prayed on time" value={stats.rate === null ? "–" : `${stats.rate}%`} highlight negative={stats.rate !== null && stats.rate < 50} />
      </StatSummary>

      <FastingCard byDate={hijri.byDate} failed={hijri.failed} />

      <section className="panel bsTablePanel prayerPanel">
        <div className="prayerDayHead">
          <div className="prayerDayTitle">
            <div className="prayerDayLine" ref={dayLineRef}>
              <h2>
                <span className="dateLong">{longDate(selectedDate)}</span>
                <span className="dateShort">{shortDate(selectedDate)}</span>
                {selectedDate === today && <span className="prayerTag today">Today</span>}
                {isFriday(selectedDate) && <span className="prayerTag friday">Jummah</span>}
              </h2>
              {selectedHijri && (
                <div className="prayerHijri">
                  <span title="Hijri date in Bangladesh">☾ {hijriLabel(selectedHijri.hijri)}</span>
                  <span className="prayerHijriAdjust" role="group" aria-label="Adjust Hijri date">
                    <button type="button" onClick={() => hijri.setOffset(hijri.offset - 1)} disabled={hijri.offset <= -2} aria-label="Hijri date one day earlier" title="Hijri date one day earlier">−</button>
                    <button type="button" onClick={() => hijri.setOffset(hijri.offset + 1)} disabled={hijri.offset >= 1} aria-label="Hijri date one day later" title="Hijri date one day later">+</button>
                    {hijri.offset !== DEFAULT_HIJRI_OFFSET && (
                      <button type="button" className="reset" onClick={() => hijri.setOffset(DEFAULT_HIJRI_OFFSET)} title="Back to Bangladesh's usual date (Saudi −1 day)">Reset</button>
                    )}
                  </span>
                </div>
              )}
            </div>
            <div className="prayerDayTags">
              {selectedFast?.kinds.map((kind) => <span key={kind} className="prayerTag fast">{FAST_LABELS[kind]}</span>)}
              {selectedFast?.ramadan && <span className="prayerTag fast">Ramadan</span>}
              {selectedFast?.forbidden && <span className="prayerTag noFast">{selectedFast.forbidden}</span>}
              {fastLeft && <span className={`prayerFastLeft${fastLeft.done ? " done" : ""}`}>{fastLeft.text}</span>}
            </div>
            <p>
              <strong>{dayProgress.logged}</strong> of 5 prayers logged
              {dayProgress.logged > 0 && <> · <strong>{dayProgress.onTime}</strong> on time</>}
              <span className={`prayerSaveState ${saveState}`} role="status">
                {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved ✓" : saveState === "error" ? "Couldn't save, try again" : ""}
              </span>
            </p>
            <div className="prayerDayBar" aria-hidden="true">
              {prayers.map(([key]) => <span key={key} className={`prayer-${selectedRecord?.[key] || "empty"}`} />)}
            </div>
          </div>
          <div className="prayerHeaderActions">
            <div className="prayerDateNav">
              <button type="button" onClick={() => setSelectedDate((date) => shiftDate(date, -1))} aria-label="Previous day" title="Previous day">‹</button>
              <input
                id="prayerDate"
                type="date"
                aria-label="Calendar date"
                value={selectedDate}
                max={today}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              />
              <button type="button" onClick={() => setSelectedDate((date) => shiftDate(date, 1))} disabled={selectedDate >= today} aria-label="Next day" title="Next day">›</button>
            </div>
            {selectedDate !== today && (
              <button type="button" className="secondaryButton prayerTodayButton" onClick={() => setSelectedDate(today)}>Today</button>
            )}
            <button type="button" className="viewTransactionsButton prayerHistoryButton" onClick={() => setShowHistory(true)}>
              <HistoryIcon /> History
            </button>
          </div>
        </div>

        <div className="prayerWeek" role="list" aria-label="This week">
          {weekDays.map((day) => {
            const record = records.find((item) => dayOf(item) === day);
            const date = new Date(`${day}T12:00:00`);
            const dayHijri = hijri.byDate.get(day);
            const dayFast = dayHijri ? fastInfo(dayHijri).kinds.map((kind) => FAST_LABELS[kind]).join(" · ") : "";
            return (
              <button
                key={day}
                type="button"
                role="listitem"
                className={`prayerWeekDay${day === selectedDate ? " selected" : ""}${day === today ? " isToday" : ""}${isFriday(day) ? " isFriday" : ""}${dayFast ? " isFast" : ""}`}
                onClick={() => setSelectedDate(day)}
                aria-label={`${longDate(day)}${dayFast ? `, ${dayFast}` : ""}${record ? "" : ", nothing logged"}`}
                aria-current={day === selectedDate ? "date" : undefined}
              >
                <small>{date.toLocaleDateString("en-US", { weekday: "short" })}</small>
                <strong>{date.getDate()}</strong>
                {dayHijri && <em className="prayerWeekHijri" title={dayFast || undefined}>{dayHijri.hijri.day}</em>}
                <span className="prayerWeekDots">
                  {prayers.map(([key]) => <i key={key} className={`prayer-${record?.[key] || "empty"}`} />)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="prayerEntryGrid">
          {prayers.map(([key, label]) => {
            const current = selectedRecord?.[key] ?? "";
            const span = plan?.windows[key];
            const isNow = timeNow?.prayer?.key === key;
            const nowSpan = isNow ? timeNow!.prayer!.span : null;
            // The prayer's time is still running inside a restricted time (Asr before sunset).
            const makruh = Boolean(nowSpan && timeNow?.restricted);
            const startsIn = isToday && span ? span.start - minuteNow : -1;
            return (
              <Fragment key={key}>
              <div className={`prayerEntryRow${nextPrayer === key ? " isNext" : ""}${isNow ? " isNow" : ""}${current ? " isLogged" : ""}`}>
                {nowSpan && (
                  <div className="prayerName">
                    <strong>
                      {prayerLabel(key, label, selectedDate)}
                      {!makruh && <span className="prayerTag now">Now</span>}
                      {makruh && (
                        <button
                          type="button"
                          className={showMakruhInfo ? "makruhInfoButton open" : "makruhInfoButton"}
                          onClick={() => setShowMakruhInfo((open) => !open)}
                          aria-expanded={showMakruhInfo}
                          aria-controls="makruh-info"
                          aria-label="Why is this a makruh time?"
                          title="Why is this a makruh time?"
                        >
                          i
                        </button>
                      )}
                    </strong>
                  </div>
                )}
                {nowSpan ? (
                  <TimeBar
                    className={makruh ? "prayerNowBar isMakruh" : "prayerNowBar"}
                    progress={spanProgress(nowSpan, minuteNow)}
                    label={`${prayerLabel(key, label, selectedDate)}, ${clock(nowSpan.start)} – ${clock(nowSpan.end)}, ${formatLeft(nowSpan.end - minuteNow)} left${makruh ? ", grace time (makruh)" : ""}`}
                  >
                    <span className="timeBarRange">{clock(nowSpan.start)} – {clock(nowSpan.end)}</span>
                    <b className="timeBarLeft">
                      {formatLeft(nowSpan.end - minuteNow)} left
                      {makruh && <span className="timeBarMakruh"> · makruh time</span>}
                    </b>
                  </TimeBar>
                ) : null}
                {nowSpan && makruh && showMakruhInfo && (
                  <div className="makruhInfo" id="makruh-info" role="note">
                    <strong>Makruh time: the sun is setting</strong>
                    <p>
                      Today&apos;s Asr is still valid until sunset ({clock(nowSpan.end)}), but delaying it into these last
                      minutes without a reason is disliked (makruh). If you haven&apos;t prayed Asr yet, pray it now rather
                      than miss it. Voluntary (nafl) prayers are not prayed at this time.
                    </p>
                  </div>
                )}
                {!nowSpan && (
                  <div className="prayerName">
                    <strong>
                      {prayerLabel(key, label, selectedDate)}
                      {nextPrayer === key && <span className="prayerTag next">Next</span>}
                    </strong>
                    <span>
                      {span ? `${clock(span.start)} – ${clock(span.end)}` : prayerTimes?.[label] ? formatPrayerTime(prayerTimes[label]) : "…"}
                    </span>
                    {nextPrayer === key && startsIn > 0 && <small className="prayerTimeLeft next">starts in {formatLeft(startsIn)}</small>}
                  </div>
                )}
                <div className="prayerOptions" role="radiogroup" aria-label={prayerLabel(key, label, selectedDate)}>
                  {statusOptions.map(([status, text, className]) => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={current === status}
                      className={`prayerOption ${className}${current === status ? " checked" : ""}`}
                      key={status}
                      disabled={saving}
                      title={current === status ? "Tap again to clear" : undefined}
                      onClick={() => saveDay({ [key]: current === status ? "" : status })}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              </div>
              {plan?.restricted.filter((item) => item.after === key).map(restrictedRow)}
              </Fragment>
            );
          })}
          <div className="prayerEntryRow reciteRow">
            <div className="prayerName">
              <strong>Recite Quran</strong>
              <span>{recitation.some(isNoneOption) ? "Untick to choose surahs" : "Tick all you read"}</span>
            </div>
            <div className="prayerOptions reciteOptions">
              {recitationOptions.map(([key, text, className]) => {
                const locked = recitationLocked(recitation, key);
                const checked = recitation.includes(key);
                return (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    className={`prayerOption ${className}${checked ? " checked" : ""}${locked ? " prayerOptionLocked" : ""}`}
                    key={key}
                    disabled={saving || locked}
                    title={locked ? (isNoneOption(key) ? "Untick the surahs to choose this" : "Untick No / N/A to choose this") : undefined}
                    onClick={() => saveDay({ recitation: toggleRecitation(recitation, key, !checked) })}
                  >
                    {text}
                  </button>
                );
              })}
            </div>
          </div>
          {(isFriday(selectedDate) || selectedRecord?.kahf) && (
            <div className="prayerEntryRow reciteRow kahfRow">
              <div className="prayerName">
                <strong>Recite Al-Kahf</strong>
                <span>Friday Sunnah</span>
              </div>
              <div className="prayerOptions" role="radiogroup" aria-label="Recite Al-Kahf">
                {kahfOptions.map(([status, text, className]) => {
                  const checked = (selectedRecord?.kahf ?? "") === status;
                  return (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      className={`prayerOption ${className}${checked ? " checked" : ""}`}
                      key={status}
                      disabled={saving}
                      onClick={() => saveDay({ kahf: checked ? "" : status })}
                    >
                      {text}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <p className="prayerLegend">Tap a choice to save it; tap it again to clear. Mosjid and Jamat count as prayed with congregation; Kaja is a prayer made up later.</p>
      </section>

      {showHistory && (
        <Modal onClose={() => setShowHistory(false)}>
          <div className="transactionDetailModal prayerHistoryModal" onMouseDown={stopPropagation}>
            <div className="formHead">
              <div>
                <h2 className="iconHeading"><HistoryIcon size={20} /> Prayer history</h2>
                <p>{filteredRecords.length} {filteredRecords.length === 1 ? "day" : "days"} logged · {periodLabel}</p>
              </div>
              <div className="prayerModalActions">
                <select value={period} onChange={(e) => setPeriod(e.target.value as PrayerPeriod)} aria-label="Prayer history period">
                  {prayerPeriodOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <button type="button" onClick={() => setShowHistory(false)} aria-label="Close">×</button>
              </div>
            </div>

            <div className="historySummary">
              <div className="historyRate">
                <strong>{stats.rate === null ? "–" : `${stats.rate}%`}</strong>
                <span>on time</span>
              </div>
              <ul className="historyCounts">
                {summaryCounts.map(([status, label, value]) => (
                  <li key={status}><i className={`prayer-${status}`} aria-hidden="true" />{label} <strong>{value}</strong></li>
                ))}
              </ul>
            </div>

            <div className="historyFilters" role="tablist" aria-label="Show">
              {historyFilterOptions.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={historyFilter === value}
                  className={historyFilter === value ? "active" : ""}
                  onClick={() => setHistoryFilter(value)}
                >
                  {label} <span>{historyFilterCounts[value]}</span>
                </button>
              ))}
            </div>

            <div className="historyList">
              {historyRows.map((record) => {
                const day = dayOf(record);
                const date = new Date(`${day}T12:00:00`);
                const friday = isFriday(day);
                const read = record.recitation?.filter((key) => !isNoneOption(key)) ?? [];
                return (
                  <button
                    type="button"
                    key={record.id}
                    className={`historyDay${day === today ? " isToday" : ""}${friday ? " isFriday" : ""}`}
                    onClick={() => { setSelectedDate(day); setShowHistory(false); }}
                    aria-label={`Open ${longDate(day)}`}
                  >
                    <span className="historyDate">
                      <small>{date.toLocaleDateString("en-US", { weekday: "short" })}</small>
                      <strong>{date.getDate()}</strong>
                      <small>{date.toLocaleDateString("en-US", { month: "short" })}</small>
                    </span>
                    <span className="historyPrayers">
                      {prayers.map(([key, label]) => (
                        <span key={key} className="historyPrayer">
                          <small>{prayerLabel(key, label, day)}</small>
                          <span className={`prayerBadge prayer-${record[key] || "empty"}`}>{statusLabels[record[key]]}</span>
                        </span>
                      ))}
                    </span>
                    <span className="historyQuran">
                      {read.map((key) => <span key={key} className="prayerBadge recite-done">{recitationLabels[key] ?? key}</span>)}
                      {record.kahf && (
                        <span className={`prayerBadge ${record.kahf === "yes" ? "recite-done" : "prayer-no"}`}>Al-Kahf{record.kahf === "yes" ? " ✓" : ": No"}</span>
                      )}
                      {!read.length && !record.kahf && (
                        <span className={`prayerBadge ${record.recitation?.includes("no") ? "prayer-no" : "prayer-empty"}`}>
                          {record.recitation?.includes("no") ? "No Quran" : record.recitation?.includes("na") ? "Quran N/A" : "Quran —"}
                        </span>
                      )}
                    </span>
                    <span className="historyEdit" aria-hidden="true"><EditIcon /></span>
                  </button>
                );
              })}
              {!historyShown.length && (
                <p className="prayerEmpty">{filteredRecords.length ? "No days match this filter" : "No prayer records in this period"}</p>
              )}
            </div>
            {historyShown.length > PAGE_SIZES[0] && <Pagination {...historyPagination} />}
          </div>
        </Modal>
      )}
    </>
  );
}
