import { NextResponse } from "next/server";
import { BENGALI_TRANSLATIONS, quranGet } from "@/lib/quran";
import { chaptersFromDb, hasSyncedQuran, syncedTranslations } from "@/lib/quran-store";
import type { QuranChapter, QuranIndex } from "@/app/lib/quran-types";

export const dynamic = "force-dynamic";

type ApiChapter = {
  id: number;
  name_simple: string;
  name_arabic: string;
  verses_count: number;
  revelation_place: string;
  bismillah_pre: boolean;
  translated_name: { name: string };
};

/** Surah list with Bangla names and revelation place, read live (cached) from the API. */
async function chaptersFromApi(): Promise<QuranChapter[]> {
  const data = await quranGet<{ chapters: ApiChapter[] }>(
    "/chapters",
    { language: "bn" },
    (result) => result.chapters.length < 114, // prelive lists only surahs 1–2
  );
  return data.chapters.map((chapter) => ({
    id: chapter.id,
    nameSimple: chapter.name_simple,
    nameArabic: chapter.name_arabic,
    nameBangla: chapter.translated_name?.name ?? "",
    versesCount: chapter.verses_count,
    revelationPlace: chapter.revelation_place,
    bismillahPre: chapter.bismillah_pre,
  }));
}

export async function GET() {
  try {
    if (await hasSyncedQuran()) {
      // Text comes from the synced database. Content Sync's quran_core has no
      // Bangla surah names, so add those from the API when it is reachable.
      const [chapters, translations, apiChapters] = await Promise.all([
        chaptersFromDb(),
        syncedTranslations(),
        chaptersFromApi().catch(() => [] as QuranChapter[]),
      ]);
      const extra = new Map(apiChapters.map((c) => [c.id, c]));
      const body: QuranIndex = {
        source: "database",
        translations,
        chapters: chapters.map((c) => ({
          ...c,
          nameBangla: extra.get(c.id)?.nameBangla ?? "",
          revelationPlace: extra.get(c.id)?.revelationPlace ?? "",
        })),
      };
      return NextResponse.json(body);
    }

    const body: QuranIndex = { source: "api", translations: BENGALI_TRANSLATIONS, chapters: await chaptersFromApi() };
    return NextResponse.json(body);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not load surahs" }, { status: 502 });
  }
}
