"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * Where prayer times are calculated: a country and one of its cities, picked in
 * the prayer page's settings and remembered on this device. Every country has
 * the calculation method used there (Aladhan method ids) and the usual start of
 * its Hijri months against Saudi Arabia's (Umm al-Qura) calendar.
 */
export type Country = { code: string; name: string; method: number; hijriOffset: number; cities: string[] };
export type PrayerLocation = { country: string; city: string };

export const COUNTRIES: Country[] = [
  { code: "BD", name: "Bangladesh", method: 3, hijriOffset: -1, cities: ["Dhaka", "Chittagong", "Khulna", "Rajshahi", "Sylhet", "Barisal", "Rangpur", "Mymensingh", "Comilla", "Narayanganj", "Gazipur", "Cox's Bazar", "Bogra", "Jessore", "Dinajpur", "Tangail", "Noakhali", "Feni", "Kushtia", "Pabna", "Faridpur", "Brahmanbaria"] },
  { code: "SA", name: "Saudi Arabia", method: 4, hijriOffset: 0, cities: ["Makkah", "Madinah", "Riyadh", "Jeddah", "Dammam", "Taif"] },
  { code: "AE", name: "United Arab Emirates", method: 16, hijriOffset: 0, cities: ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Al Ain"] },
  { code: "QA", name: "Qatar", method: 10, hijriOffset: 0, cities: ["Doha"] },
  { code: "KW", name: "Kuwait", method: 9, hijriOffset: 0, cities: ["Kuwait City"] },
  { code: "BH", name: "Bahrain", method: 8, hijriOffset: 0, cities: ["Manama"] },
  { code: "OM", name: "Oman", method: 8, hijriOffset: 0, cities: ["Muscat", "Salalah"] },
  { code: "MY", name: "Malaysia", method: 17, hijriOffset: 0, cities: ["Kuala Lumpur", "Penang", "Johor Bahru", "Kota Kinabalu"] },
  { code: "SG", name: "Singapore", method: 11, hijriOffset: 0, cities: ["Singapore"] },
  { code: "ID", name: "Indonesia", method: 20, hijriOffset: 0, cities: ["Jakarta", "Surabaya", "Bandung", "Medan"] },
  { code: "IN", name: "India", method: 1, hijriOffset: -1, cities: ["Delhi", "Mumbai", "Kolkata", "Hyderabad", "Bangalore", "Chennai", "Lucknow", "Srinagar"] },
  { code: "PK", name: "Pakistan", method: 1, hijriOffset: -1, cities: ["Karachi", "Lahore", "Islamabad", "Peshawar", "Faisalabad"] },
  { code: "NP", name: "Nepal", method: 1, hijriOffset: -1, cities: ["Kathmandu"] },
  { code: "LK", name: "Sri Lanka", method: 1, hijriOffset: 0, cities: ["Colombo"] },
  { code: "MV", name: "Maldives", method: 3, hijriOffset: 0, cities: ["Male"] },
  { code: "TR", name: "Turkey", method: 13, hijriOffset: 0, cities: ["Istanbul", "Ankara", "Izmir"] },
  { code: "EG", name: "Egypt", method: 5, hijriOffset: 0, cities: ["Cairo", "Alexandria"] },
  { code: "JO", name: "Jordan", method: 23, hijriOffset: 0, cities: ["Amman"] },
  { code: "MA", name: "Morocco", method: 21, hijriOffset: 0, cities: ["Casablanca", "Rabat"] },
  { code: "GB", name: "United Kingdom", method: 15, hijriOffset: 0, cities: ["London", "Birmingham", "Manchester", "Bradford", "Glasgow"] },
  { code: "US", name: "United States", method: 2, hijriOffset: 0, cities: ["New York", "Chicago", "Houston", "Los Angeles", "Detroit", "Dallas", "Washington"] },
  { code: "CA", name: "Canada", method: 2, hijriOffset: 0, cities: ["Toronto", "Montreal", "Vancouver", "Calgary"] },
  { code: "AU", name: "Australia", method: 3, hijriOffset: 0, cities: ["Sydney", "Melbourne", "Perth", "Brisbane"] },
  { code: "JP", name: "Japan", method: 3, hijriOffset: 0, cities: ["Tokyo", "Osaka", "Nagoya"] },
  { code: "KR", name: "South Korea", method: 3, hijriOffset: 0, cities: ["Seoul", "Busan"] },
  { code: "DE", name: "Germany", method: 3, hijriOffset: 0, cities: ["Berlin", "Munich", "Frankfurt", "Hamburg"] },
  { code: "FR", name: "France", method: 12, hijriOffset: 0, cities: ["Paris", "Marseille", "Lyon"] },
  { code: "IT", name: "Italy", method: 3, hijriOffset: 0, cities: ["Rome", "Milan"] },
];

export const DEFAULT_LOCATION: PrayerLocation = { country: "BD", city: "Dhaka" };
const STORAGE_KEY = "prayer.location.v1";
const CHANGE_EVENT = "prayer-location";

export const countryOf = (code: string) => COUNTRIES.find((country) => country.code === code) ?? COUNTRIES[0];

/** Reads a saved location, falling back to Dhaka for anything unusable. */
export function parseLocation(raw: string | null): PrayerLocation {
  try {
    const value = raw ? JSON.parse(raw) : null;
    if (value && typeof value.country === "string" && typeof value.city === "string" && value.city.trim()
      && COUNTRIES.some((country) => country.code === value.country)) {
      return { country: value.country, city: value.city.trim() };
    }
  } catch { /* bad JSON */ }
  return DEFAULT_LOCATION;
}

/** Same location? (cities compared without case). */
export const sameLocation = (a: PrayerLocation, b: PrayerLocation) =>
  a.country === b.country && a.city.toLowerCase() === b.city.toLowerCase();

/** "Dhaka|BD": a key for caches. */
export const locationKey = (location: PrayerLocation) => `${location.city.toLowerCase()}|${location.country}`;

const query = (location: PrayerLocation) =>
  `city=${encodeURIComponent(location.city)}&country=${location.country}&method=${countryOf(location.country).method}`;

/** Aladhan: one day's timings, `date` as "DD-MM-YYYY". */
export const timingsUrl = (date: string, location: PrayerLocation) =>
  `https://api.aladhan.com/v1/timingsByCity/${date}?${query(location)}`;

/** Aladhan: a Gregorian month's timings with the Umm al-Qura Hijri date. */
export const calendarUrl = (year: number, month: number, location: PrayerLocation) =>
  `https://api.aladhan.com/v1/calendarByCity/${year}/${month}?${query(location)}&calendarMethod=UAQ`;

export function savePrayerLocation(location: PrayerLocation) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(location)); } catch { /* no storage */ }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === STORAGE_KEY) onChange(); };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}
const readRaw = () => {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
};

/** The chosen location, kept in step across the page and the header. */
export function usePrayerLocation(): PrayerLocation {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => parseLocation(raw), [raw]);
}

/** The date ("YYYY-MM-DD") and minutes after midnight now in a time zone (the device's if none or unknown). */
export function zonedNow(timeZone?: string, now = new Date()) {
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
        .formatToParts(now).map((part) => [part.type, part.value])
    );
    return { date: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) + Number(parts.second) / 60 };
  } catch {
    return zonedNow(undefined, now);
  }
}
