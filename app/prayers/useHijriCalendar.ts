"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { shiftHijri, type FastDay, type HijriDate } from "../lib/fasting";

const OFFSET_KEY = "fasting.hijriOffset";
/** Bangladesh usually begins Hijri months a day after Saudi Arabia. */
export const DEFAULT_HIJRI_OFFSET = -1;
const CACHE_PREFIX = "fasting.cal.v1.";

type ApiDay = {
  timings: Record<string, string>;
  date: { gregorian: { date: string }; hijri: { day: string; month: { number: number }; year: string } };
};

const pad = (value: number) => String(value).padStart(2, "0");
/** "2026-12" moved by some months. */
const shiftMonth = (month: string, by: number) => {
  const [year, index] = month.split("-").map(Number);
  const date = new Date(year, index - 1 + by, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
};

/** One Gregorian month of Dhaka Fajr/Maghrib with the Saudi (Umm al-Qura) Hijri date, cached on the device. */
async function loadMonth(month: string): Promise<FastDay[]> {
  const key = `${CACHE_PREFIX}${month}`;
  try {
    const cached = localStorage.getItem(key);
    if (cached) return JSON.parse(cached) as FastDay[];
  } catch { /* no storage */ }
  const [year, index] = month.split("-").map(Number);
  const response = await fetch(`https://api.aladhan.com/v1/calendarByCity/${year}/${index}?city=Dhaka&country=Bangladesh&method=3&calendarMethod=UAQ`);
  const body = await response.json();
  if (!Array.isArray(body?.data)) throw new Error("calendar unavailable");
  const days: FastDay[] = (body.data as ApiDay[]).map((item) => {
    const [d, m, y] = item.date.gregorian.date.split("-");
    const hijri: HijriDate = { day: Number(item.date.hijri.day), month: item.date.hijri.month.number, year: Number(item.date.hijri.year) };
    return { date: `${y}-${m}-${d}`, hijri, fajr: item.timings.Fajr.split(" ")[0], maghrib: item.timings.Maghrib.split(" ")[0] };
  });
  try { localStorage.setItem(key, JSON.stringify(days)); } catch { /* full */ }
  return days;
}

/**
 * Hijri dates for Bangladesh (the Saudi calendar shifted by `offset` days,
 * adjustable and remembered) with each day's Fajr and Maghrib, for the months
 * around the given days ("YYYY-MM-DD").
 */
export function useHijriCalendar(forDays: string[]) {
  const [months, setMonths] = useState<Record<string, FastDay[]>>({});
  const [failed, setFailed] = useState(false);
  const [offset, setOffsetState] = useState(DEFAULT_HIJRI_OFFSET);
  const requested = useRef(new Set<string>());

  useEffect(() => {
    const saved = localStorage.getItem(OFFSET_KEY);
    const value = Number(saved);
    if (saved !== null && Number.isInteger(value) && Math.abs(value) <= 2) setOffsetState(value);
  }, []);

  // Each day's month, plus the months either side (the shift needs neighbours).
  const wanted = useMemo(() => {
    const set = new Set<string>();
    for (const day of forDays) {
      const month = day.slice(0, 7);
      [-1, 0, 1].forEach((step) => set.add(shiftMonth(month, step)));
    }
    return [...set].sort();
  }, [forDays]);

  useEffect(() => {
    for (const month of wanted) {
      if (requested.current.has(month)) continue;
      requested.current.add(month);
      loadMonth(month)
        .then((days) => setMonths((current) => ({ ...current, [month]: days })))
        .catch(() => setFailed(true));
    }
  }, [wanted]);

  const setOffset = useCallback((value: number) => {
    setOffsetState(value);
    localStorage.setItem(OFFSET_KEY, String(value));
  }, []);

  // Consecutive runs of loaded days, shifted to Bangladesh dates.
  const byDate = useMemo(() => {
    const all = Object.keys(months).sort().flatMap((month) => months[month]);
    const map = new Map<string, FastDay>();
    let run: FastDay[] = [];
    const flush = () => {
      for (const day of shiftHijri(run, offset)) map.set(day.date, day);
      run = [];
    };
    all.forEach((day, index) => {
      const previous = all[index - 1];
      if (previous && !isNextDay(previous.date, day.date)) flush();
      run.push(day);
    });
    flush();
    return map;
  }, [months, offset]);

  return { byDate, offset, setOffset, failed };
}

const isNextDay = (a: string, b: string) => {
  const date = new Date(`${a}T12:00:00`);
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` === b;
};
