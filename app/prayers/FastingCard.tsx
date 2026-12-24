"use client";

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { FAST_LABELS, fastInfo, ramadanCountdown, upcomingFasts, type FastDay } from "../lib/fasting";
import { clock, formatLeft, spanProgress, toMinutes } from "../lib/prayerTimes";
import { zonedNow } from "../lib/prayerLocation";
import TimeBar from "./TimeBar";

const pad = (value: number) => String(value).padStart(2, "0");
/** "YYYY-MM-DD" moved by some days. */
const shiftDay = (day: string, by: number) => {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() + by);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
const shortDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const fullDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/**
 * Fasting where you are: today's or tomorrow's fast (Ramadan, or a sunnah
 * fast) with the time left to iftar or to the end of suhoor, or the next fast
 * day; and how far Ramadan is. `byDate`: local Hijri dates and times
 * (useHijriCalendar); `zone`: the city's time zone, for its clock.
 */
export default function FastingCard({ byDate, failed, zone }: { byDate: Map<string, FastDay>; failed: boolean; zone?: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const bdDays = useMemo(() => [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)), [byDate]);
  const here = zonedNow(zone, now);
  const todayKey = here.date;
  const tomorrowKey = shiftDay(todayKey, 1);
  const today = byDate.get(todayKey);
  const tomorrow = byDate.get(tomorrowKey);
  const yesterday = byDate.get(shiftDay(todayKey, -1));
  const minute = here.minute;
  const upcoming = useMemo(() => upcomingFasts(bdDays, tomorrowKey, 1), [bdDays, tomorrowKey]);

  if (failed) return null; // offline: the rest of the page still works
  if (!today) {
    return <section className="panel fastCard" aria-label="Fasting"><div className="fastBody"><p className="fastNote">Loading fasting times…</p></div></section>;
  }

  const info = fastInfo(today);
  const tomorrowInfo = tomorrow ? fastInfo(tomorrow) : null;
  const fajr = toMinutes(today.fajr);
  const maghrib = toMinutes(today.maghrib);
  const labels = (kinds: typeof info.kinds) => kinds.map((kind) => FAST_LABELS[kind]).join(" · ");
  /** Ramadan is fard; a sunnah fast is your choice. */
  const optional = !info.ramadan && <span> if you are fasting</span>;

  let status: ReactNode;
  if (info.forbidden) {
    status = <p className="fastNote forbidden">{info.forbidden}: fasting is not allowed today.</p>;
  } else if (info.kinds.length && minute < fajr) {
    const nightStart = yesterday ? toMinutes(yesterday.maghrib) - 1440 : fajr - 600;
    status = (
      <>
        <p className="fastToday"><strong>Today: {labels(info.kinds)}</strong></p>
        <TimeBar className="fastBar suhoor" progress={spanProgress({ start: nightStart, end: fajr }, minute)} label={`Suhoor ends at ${clock(fajr)}, ${formatLeft(fajr - minute)} left`}>
          <span>Suhoor ends {clock(fajr)}</span>
          <b className="timeBarLeft">{formatLeft(fajr - minute)} left</b>
        </TimeBar>
      </>
    );
  } else if (info.kinds.length && minute < maghrib) {
    status = (
      <>
        <p className="fastToday"><strong>Today: {labels(info.kinds)}</strong>{optional}</p>
        <TimeBar className="fastBar" progress={spanProgress({ start: fajr, end: maghrib }, minute)} label={`Iftar at ${clock(maghrib)}, ${formatLeft(maghrib - minute)} left`}>
          <span>Iftar {clock(maghrib)}</span>
          <b className="timeBarLeft">{formatLeft(maghrib - minute)} to iftar</b>
        </TimeBar>
      </>
    );
  } else if (tomorrow && tomorrowInfo?.kinds.length) {
    const suhoorEnd = toMinutes(tomorrow.fajr) + 1440;
    status = (
      <>
        <p className="fastToday">
          {info.kinds.length > 0 && <span className="fastDone">Today&apos;s fast is complete. </span>}
          <strong>Tomorrow: {labels(tomorrowInfo.kinds)}</strong>
        </p>
        {minute >= maghrib ? (
          <TimeBar className="fastBar suhoor" progress={spanProgress({ start: maghrib, end: suhoorEnd }, minute)} label={`Suhoor ends at ${clock(suhoorEnd)} tomorrow, ${formatLeft(suhoorEnd - minute)} left`}>
            <span>Suhoor ends {clock(suhoorEnd)}</span>
            <b className="timeBarLeft">{formatLeft(suhoorEnd - minute)} left</b>
          </TimeBar>
        ) : (
          <p className="fastNote">Suhoor ends at {clock(suhoorEnd)} tomorrow · in {formatLeft(suhoorEnd - minute)}</p>
        )}
      </>
    );
  } else {
    const next = upcoming[0];
    status = (
      <p className="fastToday">
        {info.kinds.length ? <span className="fastDone">Today&apos;s fast is complete. </span> : <span>No sunnah fast today. </span>}
        {next && <>Next: <strong>{shortDate(next.day.date)}</strong> · {labels(next.info.kinds)}</>}
      </p>
    );
  }

  // Ramadan: the days to it (exact once its month is loaded, else about), or the days left in it.
  const ramadan = ramadanCountdown(today, bdDays);
  const about = ramadan.exact ? "" : "≈ ";
  const ramadanLine = ramadan.phase === "during" ? (
    <>☾ Ramadan, day <strong>{ramadan.day}</strong> · {ramadan.exact ? "" : "about "}<strong>{ramadan.left} day{ramadan.left === 1 ? "" : "s"}</strong> left</>
  ) : (
    <>☾ Ramadan in <strong>{about}{ramadan.days} day{ramadan.days === 1 ? "" : "s"}</strong> · {about}{fullDate(ramadan.date)}{ramadan.exact ? ", if the moon is sighted" : ""}</>
  );

  return (
    <section className="panel fastCard" aria-label="Fasting">
      <div className="fastBody">
        {status}
        <p className="fastRamadanSoon">{ramadanLine}</p>
      </div>
    </section>
  );
}
