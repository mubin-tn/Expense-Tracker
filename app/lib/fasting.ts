/**
 * Sunnah fasts: Monday and Thursday, and Ayyam al-Bid (the 13th, 14th and
 * 15th of each Hijri month). Days when fasting is not allowed are left out:
 * Eid al-Fitr (1 Shawwal), Eid al-Adha (10 Dhul Hijjah) and the days of
 * Tashriq (11–13 Dhul Hijjah). Ramadan is shown as Ramadan (its fast is fard).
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
export type FastKind = "monday" | "thursday" | "bid";
export type FastInfo = { kinds: FastKind[]; ramadan: boolean; forbidden: string | null };

export const HIJRI_MONTHS = [
  "Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula", "Jumada al-Akhirah",
  "Rajab", "Shaban", "Ramadan", "Shawwal", "Dhul Qadah", "Dhul Hijjah",
];
export const hijriLabel = (hijri: HijriDate) => `${hijri.day} ${HIJRI_MONTHS[hijri.month - 1] ?? ""} ${hijri.year}`;

export const FAST_LABELS: Record<FastKind, string> = { monday: "Monday fast", thursday: "Thursday fast", bid: "Ayyam al-Bid" };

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
  if (!forbidden && !ramadan) {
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

/** The next sunnah fast days from `from` (inclusive), at most `limit`. */
export function upcomingFasts(days: FastDay[], from: string, limit: number) {
  return days
    .filter((day) => day.date >= from)
    .map((day) => ({ day, info: fastInfo(day) }))
    .filter(({ info }) => info.kinds.length > 0)
    .slice(0, limit);
}
