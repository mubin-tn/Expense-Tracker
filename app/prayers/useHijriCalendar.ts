"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { shiftHijri, type FastDay, type HijriDate } from "../lib/fasting";
import { calendarUrl, countryOf, locationKey, type PrayerLocation } from "../lib/prayerLocation";

/** The Hijri adjustment, one per country ("fasting.hijriOffset" alone: Bangladesh, from before). */
const offsetKey = (country: string) => (country === "BD" ? "fasting.hijriOffset" : `fasting.hijriOffset.${country}`);
const CACHE_PREFIX = "fasting.cal.v2.";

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

/** One Gregorian month of a city's Fajr/Maghrib with the Saudi (Umm al-Qura) Hijri date, cached on the device. */
async function loadMonth(month: string, location: PrayerLocation): Promise<FastDay[]> {
  const key = `${CACHE_PREFIX}${locationKey(location)}.${month}`;
  try {
    const cached = localStorage.getItem(key);
    if (cached) return JSON.parse(cached) as FastDay[];
  } catch { /* no storage */ }
  const [year, index] = month.split("-").map(Number);
  const response = await fetch(calendarUrl(year, index, location));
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
 * Hijri dates where you are (the Saudi calendar shifted by the country's usual
 * days, adjustable and remembered per country) with each day's Fajr and
 * Maghrib, for the months around the given days ("YYYY-MM-DD").
 */
export function useHijriCalendar(forDays: string[], location: PrayerLocation) {
  const place = locationKey(location);
  const defaultOffset = countryOf(location.country).hijriOffset;
  /** Loaded months by "place|YYYY-MM". */
  const [months, setMonths] = useState<Record<string, FastDay[]>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ country: string; offset: number } | null>(null);
  const requested = useRef(new Set<string>());

  useEffect(() => {
    const raw = localStorage.getItem(offsetKey(location.country));
    const value = Number(raw);
    setSaved(raw !== null && Number.isInteger(value) && Math.abs(value) <= 2 ? { country: location.country, offset: value } : null);
  }, [location.country]);
  const offset = saved?.country === location.country ? saved.offset : defaultOffset;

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
      const key = `${place}|${month}`;
      if (requested.current.has(key)) continue;
      requested.current.add(key);
      loadMonth(month, location)
        .then((days) => {
          setMonths((current) => ({ ...current, [key]: days }));
          setFailed((current) => (current === place ? null : current));
        })
        .catch(() => {
          requested.current.delete(key); // try again next time
          setFailed(place);
        });
    }
    // `location` is the same place as `place`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, place]);

  const setOffset = useCallback((value: number) => {
    setSaved({ country: location.country, offset: value });
    try { localStorage.setItem(offsetKey(location.country), String(value)); } catch { /* no storage */ }
  }, [location.country]);

  // Consecutive runs of loaded days here, shifted to local Hijri dates.
  const byDate = useMemo(() => {
    const all = Object.keys(months).filter((key) => key.startsWith(`${place}|`)).sort().flatMap((key) => months[key]);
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
  }, [months, offset, place]);

  return { byDate, offset, defaultOffset, setOffset, failed: failed === place };
}

const isNextDay = (a: string, b: string) => {
  const date = new Date(`${a}T12:00:00`);
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` === b;
};
