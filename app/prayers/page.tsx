"use client";

import { useEffect, useMemo, useState } from "react";
import Modal, { stopPropagation } from "../components/Modal";
import Pagination, { usePagedRows } from "../components/Pagination";
import type { PrayerKey, PrayerPeriod, PrayerRecord, PrayerStatus, RecitationKey } from "../lib/types";
import { getLocalDateString, PAGE_SIZES } from "../lib/utils";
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
          ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha", "Sunrise"].map((name) => [name, timings[name]?.split(" ")[0] ?? ""])
        ));
      })
      .catch(() => setPrayerTimes(null));
  }, [selectedDate]);

  const selectedRecord = records.find((record) => dayOf(record) === selectedDate);

  const recitation = selectedRecord?.recitation ?? [];

  /** Saves the selected day with the given change (prayer status or recitation). */
  async function saveDay(changes: Partial<Record<PrayerKey, PrayerStatus>> & { recitation?: RecitationKey[] }) {
    setSaving(true);
    const body = {
      date: selectedDate,
      ...Object.fromEntries(prayers.map(([key]) => [key, selectedRecord?.[key] ?? ""])),
      recitation,
      ...changes,
    };
    try {
      const response = await fetch("/api/prayers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const saved = await response.json();
      if (saved?.id) {
        const normalized = { ...saved, date: String(saved.date).slice(0, 10) } as PrayerRecord;
        setRecords((current) => [normalized, ...current.filter((record) => dayOf(record) !== selectedDate)]);
      }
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
      if (record.recitation?.some((key) => !isNoneOption(key))) count.quranDays += 1;
    }
    const marked = count.mosque + count.jamat + count.alone + count.kaja + count.no;
    const onTime = count.mosque + count.jamat + count.alone;
    return { ...count, marked, rate: marked ? Math.round((onTime / marked) * 100) : null };
  }, [filteredRecords]);
  const { pageRows: historyRows, pagination: historyPagination } = usePagedRows(filteredRecords, period);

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

      <section className="panel bsTablePanel prayerPanel">
        <div className="sectionHeader prayerHeader">
          <div>
            <h2>Prayer Tracker</h2>
            <p>Prayer times from Aladhan · Dhaka, Bangladesh</p>
          </div>
          <div className="prayerHeaderActions">
            <button type="button" className="viewTransactionsButton prayerHistoryButton" onClick={() => setShowHistory(true)}>
              <HistoryIcon /> Prayer history
            </button>
            <div className="prayerDateLabel">
              <label htmlFor="prayerDate">Calendar date</label>
              <div className="prayerDateNav">
                <button type="button" onClick={() => setSelectedDate((date) => shiftDate(date, -1))} aria-label="Previous day" title="Previous day">‹</button>
                <input
                  id="prayerDate"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                />
                <button type="button" onClick={() => setSelectedDate((date) => shiftDate(date, 1))} aria-label="Next day" title="Next day">›</button>
              </div>
            </div>
          </div>
        </div>

        <div className="prayerEntryGrid">
          {prayers.map(([key, label]) => (
            <div className="prayerEntryRow" key={key}>
              <div className="prayerName">
                <strong>{label}</strong>
                <span>{prayerTimes?.[label] ? formatPrayerTime(prayerTimes[label]) : "Loading…"}</span>
              </div>
              <div className="prayerOptions">
                {statusOptions.map(([status, text, className, score]) => (
                  <label className={`prayerOption ${className}`} key={status} title={score}>
                    <input
                      type="radio"
                      name={key}
                      checked={(selectedRecord?.[key] ?? "") === status}
                      disabled={saving}
                      onChange={() => saveDay({ [key]: status })}
                    />
                    <span>{text}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          <div className="prayerEntryRow reciteRow">
            <div className="prayerName">
              <strong>Recite Quran</strong>
              <span>{recitation.some(isNoneOption) ? "Untick to choose surahs" : "Tick all you read"}</span>
            </div>
            <div className="prayerOptions reciteOptions">
              {recitationOptions.map(([key, text, className]) => {
                const locked = recitationLocked(recitation, key);
                return (
                <label
                  className={`prayerOption ${className}${locked ? " prayerOptionLocked" : ""}`}
                  key={key}
                  title={locked ? (isNoneOption(key) ? "Untick the surahs to choose this" : "Untick No / N/A to choose this") : undefined}
                >
                  <input
                    type="checkbox"
                    checked={recitation.includes(key)}
                    disabled={saving || locked}
                    onChange={(e) => saveDay({ recitation: toggleRecitation(recitation, key, e.target.checked) })}
                  />
                  <span>{text}</span>
                </label>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {showHistory && (
        <Modal onClose={() => setShowHistory(false)}>
          <div className="transactionDetailModal prayerHistoryModal" onMouseDown={stopPropagation}>
            <div className="formHead">
              <div>
                <h2 className="iconHeading"><HistoryIcon size={20} /> Prayer history</h2>
                <p>Saved prayer records</p>
              </div>
              <div className="prayerModalActions">
                <select value={period} onChange={(e) => setPeriod(e.target.value as PrayerPeriod)} aria-label="Prayer history period">
                  {prayerPeriodOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <button type="button" onClick={() => setShowHistory(false)}>×</button>
              </div>
            </div>
            <div className="tableWrap">
              <table className="prayerHistoryTable">
                <thead>
                  <tr><th>Date</th><th>Fajr</th><th>Dhuhr</th><th>Asr</th><th>Maghrib</th><th>Isha</th><th>Quran</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {historyRows.map((record) => (
                    <tr key={record.id}>
                      <td>{new Date(`${dayOf(record)}T12:00:00`).toLocaleDateString("en-GB")}</td>
                      {prayers.map(([key]) => (
                        <td key={key}><span className={`prayerBadge prayer-${record[key] || "empty"}`}>{statusLabels[record[key]]}</span></td>
                      ))}
                      <td>
                        {record.recitation?.length ? (
                          <span className="reciteBadges">
                            {record.recitation.map((key) => (
                              <span key={key} className={`prayerBadge ${key === "no" ? "prayer-no" : key === "na" ? "prayer-na" : "recite-done"}`}>{recitationLabels[key] ?? key}</span>
                            ))}
                          </span>
                        ) : (
                          <span className="prayerBadge prayer-empty">—</span>
                        )}
                      </td>
                      <td>
                        <button type="button" className="edit" onClick={() => { setSelectedDate(dayOf(record)); setShowHistory(false); }} aria-label="Edit this day" title="Edit"><EditIcon /></button>
                      </td>
                    </tr>
                  ))}
                  {!filteredRecords.length && <tr><td colSpan={8} className="prayerEmpty">No prayer records in this period</td></tr>}
                </tbody>
              </table>
            </div>
            {filteredRecords.length > PAGE_SIZES[0] && <Pagination {...historyPagination} />}
          </div>
        </Modal>
      )}
    </>
  );
}
