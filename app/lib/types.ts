export type Expense = {
  id: number;
  title: string;
  amount: number;
  type: string;
  category: string;
  account: string;
  moneyIn: number;
  moneyOut: number;
  notes: string;
  person?: string;
  sourceBank?: string;
  destinationBank?: string;
  createdAt: string;
};

export type PeriodOption = "today" | "currentMonth" | "lastMonth" | "last2Months" | "last6Months" | "lastQuarter" | "currentQuarter" | "lastYear" | "currentYear";

export type PrayerKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

export type PrayerStatus = "mosque" | "jamat" | "alone" | "kaja" | "no" | "na";

/** Quran recited on a day. "no" and "na" are used on their own. */
export type RecitationKey = "yasin" | "rahman" | "waqiah" | "mulk" | "others" | "no" | "na";

export type KahfStatus = "yes" | "no" | "";

export type PrayerRecord = {
  id: number;
  date: string;
  recitation?: RecitationKey[];
  /** Fridays: recited Surah Al-Kahf. */
  kahf?: KahfStatus;
} & Record<PrayerKey, PrayerStatus | "">;

export type PrayerPeriod = "last40" | "currentMonth" | "lastMonth" | "lastQuarter" | "currentQuarter" | "last6Months" | "lastYear" | "currentYear";
