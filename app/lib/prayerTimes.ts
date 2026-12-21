import type { PrayerKey } from "./types";

/**
 * Prayer windows and the times salah is not prayed (makruh), worked out from
 * the day's times ("HH:MM", 24-hour) as minutes after midnight.
 *
 * - Fajr lasts until sunrise; Dhuhr until Asr; Asr until sunset; Maghrib until
 *   Isha; Isha until the next Fajr.
 * - Restricted: from sunrise until the sun is up (about 15 minutes), the
 *   few minutes around zawal before Dhuhr, and the last minutes before sunset.
 */
export type DayTimes = { Fajr: string; Sunrise: string; Dhuhr: string; Asr: string; Sunset?: string; Maghrib: string; Isha: string };
export type Span = { start: number; end: number };
export type RestrictedKey = "sunrise" | "zawal" | "sunset";
export type Restricted = Span & { key: RestrictedKey; label: string; after: PrayerKey };

export const SUNRISE_MINUTES = 15;
export const ZAWAL_MINUTES = 10;
export const SUNSET_MINUTES = 15;
const DAY = 24 * 60;

export const toMinutes = (time: string | undefined) => {
  const match = /^(\d{1,2}):(\d{2})/.exec(time ?? "");
  return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
};

/** The windows and restricted times for one day, or null when a time is missing. */
export function dayPlan(times: Partial<DayTimes>) {
  const fajr = toMinutes(times.Fajr);
  const sunrise = toMinutes(times.Sunrise);
  const dhuhr = toMinutes(times.Dhuhr);
  const asr = toMinutes(times.Asr);
  const maghrib = toMinutes(times.Maghrib);
  const sunset = toMinutes(times.Sunset) || maghrib;
  const isha = toMinutes(times.Isha);
  if ([fajr, sunrise, dhuhr, asr, maghrib, sunset, isha].some(Number.isNaN)) return null;

  const windows: Record<PrayerKey, Span> = {
    fajr: { start: fajr, end: sunrise },
    dhuhr: { start: dhuhr, end: asr },
    asr: { start: asr, end: sunset },
    maghrib: { start: maghrib, end: isha },
    isha: { start: isha, end: fajr + DAY },
  };
  const restricted: Restricted[] = [
    { key: "sunrise", label: "Sunrise", after: "fajr", start: sunrise, end: sunrise + SUNRISE_MINUTES },
    { key: "zawal", label: "Zawal (midday)", after: "fajr", start: dhuhr - ZAWAL_MINUTES, end: dhuhr },
    { key: "sunset", label: "Sunset", after: "asr", start: sunset - SUNSET_MINUTES, end: sunset },
  ];
  return { windows, restricted };
}
export type DayPlan = NonNullable<ReturnType<typeof dayPlan>>;

/** Share of a span gone by at `now` (0–1). */
export const spanProgress = (span: Span, now: number) => Math.min(1, Math.max(0, (now - span.start) / (span.end - span.start)));

/**
 * What time it is at `now`, as two separate answers: the prayer whose time it
 * is, and any restricted time. They can overlap: the last minutes before
 * sunset are still Asr time (that day's Asr is valid until sunset), but
 * praying then without reason is disliked.
 */
export function nowIn(plan: DayPlan, now: number): {
  prayer: { key: PrayerKey; span: Span } | null;
  restricted: { key: RestrictedKey; span: Span } | null;
} {
  const hit = plan.restricted.find((item) => now >= item.start && now < item.end);
  const restricted = hit ? { key: hit.key, span: { start: hit.start, end: hit.end } } : null;
  // Before Fajr it is still last night's Isha.
  const at = now < plan.windows.fajr.start ? now + DAY : now;
  for (const [key, span] of Object.entries(plan.windows) as [PrayerKey, Span][]) {
    if (at >= span.start && at < span.end) {
      return { prayer: { key, span: at === now ? span : { start: span.start - DAY, end: span.end - DAY } }, restricted };
    }
  }
  return { prayer: null, restricted };
}

/** "1h 05m", "12m", "under a minute". */
export function formatLeft(minutes: number) {
  const whole = Math.ceil(minutes);
  if (whole <= 0) return "under a minute";
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  return hours ? `${hours}h ${String(rest).padStart(2, "0")}m` : `${rest}m`;
}

/** Minutes after midnight → "5:12 AM". */
export function clock(minutes: number) {
  const value = ((Math.round(minutes) % DAY) + DAY) % DAY;
  const hour = Math.floor(value / 60);
  return `${hour % 12 || 12}:${String(value % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}
