/** Bangla tafsirs from the Quran Foundation Content API (shared by server and client). */
export const BENGALI_TAFSIRS = [
  { id: 165, name: "তাফসীরে আহসানুল বায়ান", source: "Tafsir Ahsanul Bayaan · Bayaan Foundation" },
  { id: 166, name: "তাফসীরে আবু বকর যাকারিয়া", source: "Tafsir Abu Bakr Zakaria · King Fahd Quran Printing Complex" },
  { id: 164, name: "তাফসীরে ইবনে কাসীর", source: "Tafseer ibn Kathir · Tawheed Publication" },
  { id: 381, name: "তাফসীরে ফাতহুল মাজীদ", source: "Tafsir Fathul Majid · AbdulRahman Bin Hasan Al-Alshaikh" },
] as const;

export const DEFAULT_TAFSIR = 165;

export type QuranTafsir = {
  tafsirId: number;
  /** Ayah asked for, e.g. "67:12". */
  key: string;
  /** Every ayah this explanation covers (some tafsirs explain several together). */
  verses: string[];
  /** Plain-text paragraphs; empty when this tafsir has nothing for the ayah. */
  paragraphs: string[];
};
