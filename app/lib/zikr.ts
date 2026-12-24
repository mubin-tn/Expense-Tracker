/**
 * Zikr: the counter's default list, the morning / evening adhkar checklist
 * and the date maths behind the dashboard. Days are "YYYY-MM-DD" strings.
 */

export type Dhikr = { id: number; name: string; arabic: string; target: number; archived?: boolean };
export type DhikrCount = { dhikrId: number; date: string; count: number };
export type AdhkarDay = { date: string; morning: string[]; evening: string[] };
export type AdhkarTime = "morning" | "evening";

/** Given to a user the first time they open Zikr. */
export const DEFAULT_DHIKRS: Omit<Dhikr, "id">[] = [
  { name: "SubhanAllah", arabic: "سُبْحَانَ اللّٰهِ", target: 33 },
  { name: "Alhamdulillah", arabic: "اَلْحَمْدُ لِلّٰهِ", target: 33 },
  { name: "Allahu Akbar", arabic: "اَللّٰهُ أَكْبَرُ", target: 34 },
  { name: "La ilaha illallah", arabic: "لَا إِلٰهَ إِلَّا اللّٰهُ", target: 100 },
  { name: "Astaghfirullah", arabic: "أَسْتَغْفِرُ اللّٰهَ", target: 100 },
  { name: "Salawat", arabic: "اَللّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ", target: 100 },
  { name: "SubhanAllahi wa bihamdihi", arabic: "سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ", target: 100 },
  { name: "La hawla wa la quwwata illa billah", arabic: "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ", target: 100 },
];

/**
 * The morning / evening checklist. `orders` are the matching entries in the
 * full adhkar text (public/data/adhkar.json), shown in the reader.
 */
export const ADHKAR_ITEMS: { key: string; name: string; times: number; orders: number[] }[] = [
  { key: "ayatulKursi", name: "Ayatul Kursi", times: 1, orders: [2] },
  { key: "quls", name: "Ikhlas, Falaq, Nas", times: 3, orders: [4, 5, 6] },
  { key: "sayyidulIstighfar", name: "Sayyidul Istighfar", times: 1, orders: [11] },
  { key: "bismillah", name: "Bismillahilladhi la yadurru…", times: 3, orders: [20] },
  { key: "raditu", name: "Raditu billahi rabba…", times: 3, orders: [21] },
  { key: "hasbiyallah", name: "Hasbiyallahu la ilaha illa huwa…", times: 7, orders: [17] },
  { key: "afiyah", name: "Allahumma inni as'alukal 'afwa wal 'afiyah…", times: 1, orders: [18] },
  { key: "subhanAllahiWaBihamdihi", name: "SubhanAllahi wa bihamdihi", times: 100, orders: [34] },
];

/** Arabic without its vowel marks, and with one kind of alif, to compare words. */
const bareArabic = (text: string) => text.replace(/[\u064B-\u065F\u0670\u06E1]/g, "").replace(/[أإآٱ]/g, "ا");

/**
 * Adhkar entries that are also on the zikr counter: reading them in the
 * adhkar adds to that zikr's count. Entry order → how to find the zikr.
 */
const COUNTED_ADHKAR: Record<number, { name: RegExp; arabic: string }> = {
  33: { name: /astaghfir/i, arabic: "استغفر" }, // Astaghfirullaha wa atubu ilaih, 100 times
};

/** The counter zikr an adhkar entry adds to, if any (by its name or its Arabic). */
export function counterFor(order: number, dhikrs: Dhikr[]) {
  const match = COUNTED_ADHKAR[order];
  if (!match) return null;
  const usable = dhikrs.filter((item) => !item.archived);
  return usable.find((item) => match.name.test(item.name)) ?? usable.find((item) => bareArabic(item.arabic).includes(match.arabic)) ?? null;
}

/** One adhkar in full, from public/data/adhkar.json. */
export type AdhkarEntry = {
  order: number;
  /** 0 morning and evening, 1 morning only, 2 evening only */
  type: 0 | 1 | 2;
  count: number;
  arabic: string;
  transliteration: string;
  translation: string;
  virtue: string;
  source: string;
  audio: string;
};
export const forTime = (entry: AdhkarEntry, time: AdhkarTime) => entry.type === 0 || entry.type === (time === "morning" ? 1 : 2);

export const ADHKAR_KEYS = ADHKAR_ITEMS.map((item) => item.key);

/** Every adhkar item ticked. */
export const adhkarComplete = (keys: string[] | undefined) => ADHKAR_KEYS.every((key) => keys?.includes(key));

const pad = (value: number) => String(value).padStart(2, "0");
const toKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const fromKey = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};

/** Moves a day by some days. */
export const shiftDay = (day: string, days: number) => {
  const date = fromKey(day);
  date.setDate(date.getDate() + days);
  return toKey(date);
};

/** The `count` days ending at `last`, oldest first. */
export const lastDays = (last: string, count: number) => Array.from({ length: count }, (_, index) => shiftDay(last, index - count + 1));

/** The 1st of `today`'s month up to today. */
export const monthToDate = (today: string) => lastDays(today, Number(today.slice(8, 10)));

/**
 * Days in a row with something done, counting back from today. A day not
 * done yet today doesn't break the streak; it starts from yesterday instead.
 */
export function streak(done: Set<string>, today: string) {
  let day = done.has(today) ? today : shiftDay(today, -1);
  let count = 0;
  while (done.has(day)) {
    count += 1;
    day = shiftDay(day, -1);
  }
  return count;
}

/** Totals per day (all zikr together). */
export function totalsByDay(counts: DhikrCount[]) {
  const totals = new Map<string, number>();
  for (const row of counts) totals.set(row.date, (totals.get(row.date) ?? 0) + row.count);
  return totals;
}

/** Sum of the given days. */
export const sumDays = (totals: Map<string, number>, days: string[]) => days.reduce((sum, day) => sum + (totals.get(day) ?? 0), 0);

// ---- Month dashboard

/** "2026-12" → every day of that month, in order. */
export const monthDays = (month: string) => {
  const [year, index] = month.split("-").map(Number);
  const length = new Date(year, index, 0).getDate();
  return Array.from({ length }, (_, day) => `${month}-${pad(day + 1)}`);
};

/** Moves a month ("YYYY-MM") by some months. */
export const shiftMonth = (month: string, by: number) => {
  const [year, index] = month.split("-").map(Number);
  const date = new Date(year, index - 1 + by, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
};

/** Calendar rows for a month, weeks starting on Saturday; null pads the first and last week. */
export function monthGrid(month: string): (string | null)[][] {
  const days = monthDays(month);
  const lead = (fromKey(days[0]).getDay() + 1) % 7; // Saturday = 0
  const cells: (string | null)[] = [...Array(lead).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
}

/** Shade 0–4 for a day's total against the month's best day. */
export const heatLevel = (value: number, max: number) => (value <= 0 || max <= 0 ? 0 : Math.min(4, Math.ceil((value / max) * 4)));

/** Totals for the days of a month up to `today` (days after it don't count yet). */
export function monthStats(totals: Map<string, number>, days: string[], today: string) {
  const counted = days.filter((day) => day <= today);
  let best: { day: string; value: number } | null = null;
  let total = 0;
  let active = 0;
  for (const day of counted) {
    const value = totals.get(day) ?? 0;
    total += value;
    if (value > 0) active += 1;
    if (value > 0 && (!best || value > best.value)) best = { day, value };
  }
  return { total, active, elapsed: counted.length, average: counted.length ? Math.round(total / counted.length) : 0, best };
}
