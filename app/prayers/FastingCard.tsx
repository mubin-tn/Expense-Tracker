"use client";

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { FAST_LABELS, fastInfo, upcomingFasts, type FastDay } from "../lib/fasting";
import { clock, formatLeft, spanProgress, toMinutes } from "../lib/prayerTimes";
import TimeBar from "./TimeBar";

const pad = (value: number) => String(value).padStart(2, "0");
const dayKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const shortDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/**
 * Sunnah fasting for Bangladesh: today's or tomorrow's fast (Monday, Thursday,
 * Ayyam al-Bid) with the time left to iftar or to the end of suhoor, or the
 * next fast day. `byDate`: Bangladesh Hijri dates and times (useHijriCalendar).
 */
export default function FastingCard({ byDate, failed }: { byDate: Map<string, FastDay>; failed: boolean }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const bdDays = useMemo(() => [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)), [byDate]);
  const todayKey = dayKey(now);
  const tomorrowKey = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const today = byDate.get(todayKey);
  const tomorrow = byDate.get(tomorrowKey);
  const yesterday = byDate.get(dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)));
  const minute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const upcoming = useMemo(() => upcomingFasts(bdDays, tomorrowKey, 1), [bdDays, tomorrowKey]);

  if (failed) return null; // offline: the rest of the page still works
  if (!today) {
    return <section className="panel fastCard" aria-label="Sunnah fasting"><div className="fastBody"><p className="fastNote">Loading fasting times…</p></div></section>;
  }

  const info = fastInfo(today);
  const tomorrowInfo = tomorrow ? fastInfo(tomorrow) : null;
  const fajr = toMinutes(today.fajr);
  const maghrib = toMinutes(today.maghrib);
  const labels = (kinds: typeof info.kinds) => kinds.map((kind) => FAST_LABELS[kind]).join(" · ");

  let status: ReactNode;
  if (info.forbidden) {
    status = <p className="fastNote forbidden">{info.forbidden}: fasting is not allowed today.</p>;
  } else if (info.ramadan) {
    status = <p className="fastNote">Ramadan: the fast of today is fard. Iftar at {clock(maghrib)}.</p>;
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
        <p className="fastToday"><strong>Today: {labels(info.kinds)}</strong> <span>if you are fasting</span></p>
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

  return (
    <section className="panel fastCard" aria-label="Sunnah fasting">
      <div className="fastBody">
        {status}
      </div>
    </section>
  );
}
