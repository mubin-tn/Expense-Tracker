/**
 * Fast days: Ramadan (fard), and the sunnah fasts: Monday and Thursday, Ayyam
 * al-Bid (the 13th, 14th and 15th of each Hijri month), Arafah (9 Dhul
 * Hijjah), Tasu'a and Ashura (9 and 10 Muharram) and six days of Shawwal (any
 * day after Eid). Days when fasting is not allowed are left out: Eid al-Fitr
 * (1 Shawwal), Eid al-Adha (10 Dhul Hijjah) and the days of Tashriq (11–13
 * Dhul Hijjah). In Ramadan every day is its fast, so the sunnah ones aren't listed.
 */

export type HijriDate = { day: number; month: number; year: number };
export type FastDay = {
  /** YYYY-MM-DD */
  date: string;
  hijri: HijriDate;
  /** "05:12", 24-hour */
  fajr: string;
  maghrib: string;
};
export type FastKind = "ramadan" | "arafah" | "tasua" | "ashura" | "shawwal" | "monday" | "thursday" | "bid";
export type FastInfo = { kinds: FastKind[]; ramadan: boolean; forbidden: string | null };

export const HIJRI_MONTHS = [
  "Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula", "Jumada al-Akhirah",
  "Rajab", "Shaban", "Ramadan", "Shawwal", "Dhul Qadah", "Dhul Hijjah",
];
export const hijriLabel = (hijri: HijriDate) => `${hijri.day} ${HIJRI_MONTHS[hijri.month - 1] ?? ""} ${hijri.year}`;

export const FAST_LABELS: Record<FastKind, string> = {
  ramadan: "Ramadan",
  arafah: "Day of Arafah",
  tasua: "Tasu'a",
  ashura: "Ashura",
  shawwal: "Six of Shawwal",
  monday: "Monday fast",
  thursday: "Thursday fast",
  bid: "Ayyam al-Bid",
};

const weekday = (date: string) => new Date(`${date}T12:00:00`).getDay();

/** Which sunnah fasts fall on a day, and whether fasting is not allowed then. */
export function fastInfo(day: Pick<FastDay, "date" | "hijri">): FastInfo {
  const { day: d, month } = day.hijri;
  const forbidden =
    month === 10 && d === 1 ? "Eid al-Fitr"
      : month === 12 && d === 10 ? "Eid al-Adha"
      : month === 12 && d >= 11 && d <= 13 ? "Days of Tashriq"
      : null;
  const ramadan = month === 9;
  const kinds: FastKind[] = [];
  if (ramadan) kinds.push("ramadan");
  else if (!forbidden) {
    // The special days first, then the weekly and monthly ones.
    if (month === 12 && d === 9) kinds.push("arafah");
    if (month === 1 && d === 9) kinds.push("tasua");
    if (month === 1 && d === 10) kinds.push("ashura");
    if (month === 10 && d >= 2) kinds.push("shawwal");
    const wd = weekday(day.date);
    if (wd === 1) kinds.push("monday");
    if (wd === 4) kinds.push("thursday");
    if (d >= 13 && d <= 15) kinds.push("bid");
  }
  return { kinds, ramadan, forbidden };
}

/**
 * Bangladesh starts each Hijri month by its own moon sighting, usually a day
 * after Saudi Arabia. Given days with the Saudi (Umm al-Qura) date, in order
 * and without gaps, each day takes the Saudi date of the day `offset` days
 * away (−1: the day before). Days with no such neighbour are dropped.
 */
export function shiftHijri<T extends { hijri: HijriDate }>(days: T[], offset: number): T[] {
  const result: T[] = [];
  days.forEach((day, index) => {
    const source = days[index + offset];
    if (source) result.push({ ...day, hijri: source.hijri });
  });
  return result;
}

/** The next fast days (Ramadan and sunnah) from `from` (inclusive), at most `limit`. */
export function upcomingFasts(days: FastDay[], from: string, limit: number) {
  return days
    .filter((day) => day.date >= from)
    .map((day) => ({ day, info: fastInfo(day) }))
    .filter(({ info }) => info.kinds.length > 0)
    .slice(0, limit);
}

/** The first day of Ramadan among the days, on or after `from`, if it's there. */
export function ramadanStart(days: FastDay[], from: string) {
  return days.find((day, index) => day.date >= from && day.hijri.month === 9 && day.hijri.day === 1 && days[index - 1]?.hijri.month !== 9) ?? null;
}

/** The average length of a Hijri month, in days. */
const LUNAR_MONTH = 29.530589;
const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + days);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
};
const daysBetween = (from: string, to: string) =>
  Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86400000);

export type RamadanCountdown =
  | { phase: "before"; days: number; date: string; exact: boolean }
  | { phase: "during"; day: number; left: number; exact: boolean };

/**
 * How far Ramadan is from `today`: the days to its first day (and that date),
 * or during Ramadan which day it is and how many are left. Exact when the day
 * is among the loaded `days`; otherwise estimated from the Hijri date with the
 * average month length (a day or two either way).
 */
export function ramadanCountdown(today: FastDay, days: FastDay[]): RamadanCountdown {
  const { day, month } = today.hijri;
  if (month === 9) {
    const eid = days.find((item) => item.date > today.date && item.hijri.month === 10 && item.hijri.day === 1);
    if (eid) return { phase: "during", day, left: daysBetween(today.date, eid.date), exact: true };
    return { phase: "during", day, left: Math.max(1, Math.round(LUNAR_MONTH) - day + 1), exact: false };
  }
  const start = ramadanStart(days, addDays(today.date, 1));
  if (start) return { phase: "before", days: daysBetween(today.date, start.date), date: start.date, exact: true };
  const monthsAhead = (9 - month + 12) % 12;
  const estimate = Math.round(monthsAhead * LUNAR_MONTH - (day - 1));
  return { phase: "before", days: estimate, date: addDays(today.date, estimate), exact: false };
}
