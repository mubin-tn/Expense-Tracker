"use client";

import { createContext, ReactNode, useContext, useEffect, useRef, useState } from "react";
import type { QuranChapter, QuranIndex, QuranScript, QuranTranslationOption, QuranVerse, QuranVersePage } from "../lib/quran-types";

const STORAGE_KEY = "quran-settings";

export type QuranSettings = {
  surah: number;
  translation: number;
  /** Bangla tafsir shown from the ayah's left bar (শব্দে শব্দে). */
  tafsir: number;
  // শব্দে শব্দে
  showWords: boolean;
  showTranslation: boolean;
  showTransliteration: boolean;
  wordFontSize: number;
  wordScript: QuranScript;
  wordBold: boolean;
  // আল কুরআন (ayah by ayah)
  readFontSize: number;
  readScript: QuranScript;
  readBold: boolean;
  /** Draft Bangla pronunciation, off until turned on. */
  readShowTranslit: boolean;
  readShowTranslation: boolean;
  // হিফজ
  hifzFontSize: number;
  hifzHide: boolean;
  /** printed layout: 1 Saudi 15-line, 6 Indo-Pak 15-line */
  hifzMushaf: number;
  hifzPage: number;
  hifzScript: QuranScript;
  hifzBold: boolean;
};

const defaultSettings: QuranSettings = {
  surah: 1,
  translation: 161,
  tafsir: 165,
  showWords: true,
  showTranslation: true,
  showTransliteration: false,
  wordFontSize: 30,
  wordScript: "indopak",
  wordBold: false,
  readFontSize: 30,
  readScript: "indopak",
  readBold: false,
  readShowTranslit: false,
  readShowTranslation: true,
  hifzFontSize: 30,
  hifzHide: false,
  hifzMushaf: 1,
  hifzPage: 1,
  hifzScript: "indopak",
  hifzBold: false,
};

type QuranContextValue = {
  chapters: QuranChapter[];
  translations: QuranTranslationOption[];
  settings: QuranSettings;
  update: (changes: Partial<QuranSettings>) => void;
  chapter?: QuranChapter;
  translation?: QuranTranslationOption;
  verses: QuranVerse[];
  nextPage: number | null;
  loading: boolean;
  error: string;
  loadVerses: (page: number) => void;
};

const QuranContext = createContext<QuranContextValue | null>(null);

export function useQuran() {
  const value = useContext(QuranContext);
  if (!value) throw new Error("useQuran must be used inside <QuranProvider>");
  return value;
}

/**
 * Surah list, selected surah, display settings and loaded ayahs, shared by the
 * Quran sub-tabs so switching between them keeps your place.
 */
export default function QuranProvider({ children }: { children: ReactNode }) {
  const [chapters, setChapters] = useState<QuranChapter[]>([]);
  const [translations, setTranslations] = useState<QuranTranslationOption[]>([]);
  const [settings, setSettings] = useState<QuranSettings>(defaultSettings);
  const [verses, setVerses] = useState<QuranVerse[]>([]);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const requestId = useRef(0);

  const update = (changes: Partial<QuranSettings>) => setSettings((current) => ({ ...current, ...changes }));

  // Restore last-read surah and display options, then load the surah list.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
      setSettings({ ...defaultSettings, ...saved });
    } catch {
      /* ignore bad saved settings */
    }
    setReady(true);
    fetch("/api/quran/chapters")
      .then((response) => response.json())
      .then((data: QuranIndex) => {
        if (!Array.isArray(data.chapters)) throw new Error();
        setChapters(data.chapters);
        setTranslations(data.translations);
        // Saved translation may not be available (e.g. not synced): use the first one.
        setSettings((current) => data.translations.some((t) => t.id === current.translation)
          ? current
          : { ...current, translation: data.translations[0]?.id ?? current.translation });
      })
      .catch(() => setError("সূরার তালিকা লোড করা যায়নি"));
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [ready, settings]);

  async function loadVerses(page: number) {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/quran/chapters/${settings.surah}?page=${page}&translation=${settings.translation}`);
      if (!response.ok) throw new Error();
      const data = (await response.json()) as QuranVersePage;
      if (id !== requestId.current) return; // a newer request replaced this one
      setVerses((current) => (page === 1 ? data.verses : [...current, ...data.verses]));
      setNextPage(data.nextPage);
    } catch {
      if (id === requestId.current) setError("আয়াত লোড করা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }

  // Reload from the first ayah whenever the surah or translation changes.
  useEffect(() => {
    if (!ready) return;
    setVerses([]);
    setNextPage(null);
    loadVerses(1);
    window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, settings.surah, settings.translation]);

  const value: QuranContextValue = {
    chapters,
    translations,
    settings,
    update,
    chapter: chapters.find((item) => item.id === settings.surah),
    translation: translations.find((item) => item.id === settings.translation),
    verses,
    nextPage,
    loading,
    error,
    loadVerses,
  };

  return <QuranContext.Provider value={value}>{children}</QuranContext.Provider>;
}
