import { NextResponse } from "next/server";
import { BENGALI_TRANSLATIONS, quranGet, stripHtml } from "@/lib/quran";
import { hasSyncedQuran, versesFromDb, VERSES_PER_PAGE } from "@/lib/quran-store";
import type { QuranVersePage } from "@/app/lib/quran-types";

export const dynamic = "force-dynamic";

type ApiWord = {
  id: number;
  position: number;
  char_type_name: string;
  text?: string;
  text_indopak?: string;
  text_indopak_nastaleeq?: string;
  text_qpc_hafs?: string;
  translation?: { text: string | null };
  transliteration?: { text: string | null };
};

type ApiVerse = {
  verse_key: string;
  verse_number: number;
  text_indopak_nastaleeq?: string;
  text_qpc_hafs?: string;
  text_uthmani?: string;
  words: ApiWord[];
  translations?: { text: string }[];
};

type ApiResponse = {
  verses: ApiVerse[];
  pagination: { next_page: number | null; total_records: number };
};

/**
 * Ayahs of a surah, 20 at a time, with both scripts: Indo-Pak (`arabic`) and
 * Uthmani (`uthmani`, QPC Hafs text for the UthmanicHafs font), so the page can
 * switch scripts without reloading.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const chapter = Number(id);
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > 114) {
    return NextResponse.json({ error: "Invalid surah" }, { status: 400 });
  }

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const requested = Number(searchParams.get("translation"));
  const translation = BENGALI_TRANSLATIONS.some((t) => t.id === requested) ? requested : BENGALI_TRANSLATIONS[0].id;
  const paging = { per_page: String(VERSES_PER_PAGE), page: String(page) };

  try {
    if (await hasSyncedQuran()) {
      const body = await versesFromDb(chapter, page, translation);
      // Content Sync's quran_core has no Uthmani word text; add it from the API (cached live read).
      try {
        const live = await quranGet<ApiResponse>(`/verses/by_chapter/${chapter}`, {
          words: "true", word_fields: "text_qpc_hafs", fields: "text_qpc_hafs,text_uthmani", ...paging,
        });
        const byKey = new Map(live.verses.map((v) => [v.verse_key, v]));
        for (const verse of body.verses) {
          const match = byKey.get(verse.key);
          verse.uthmani = match?.text_qpc_hafs ?? "";
          verse.plain = match?.text_uthmani ?? "";
          verse.words.forEach((word, index) => {
            word.uthmani = match?.words[index]?.text_qpc_hafs ?? "";
          });
        }
      } catch (error) {
        console.warn("Uthmani text unavailable", error);
      }
      return NextResponse.json(body);
    }

    // Not synced yet: read live from the API.
    const data = await quranGet<ApiResponse>(`/verses/by_chapter/${chapter}`, {
      language: "bn", // word-by-word meanings in Bangla
      words: "true",
      word_fields: "text_indopak_nastaleeq,text_indopak,text_qpc_hafs",
      fields: "text_indopak_nastaleeq,text_qpc_hafs,text_uthmani",
      translations: String(translation),
      ...paging,
    });

    const body: QuranVersePage = {
      verses: data.verses.map((verse) => ({
        key: verse.verse_key,
        number: verse.verse_number,
        arabic: verse.text_indopak_nastaleeq ?? "",
        uthmani: verse.text_qpc_hafs ?? "",
        plain: verse.text_uthmani ?? "",
        translation: stripHtml(verse.translations?.[0]?.text ?? ""),
        words: verse.words.map((word) => ({
          id: word.id,
          type: word.char_type_name,
          arabic: word.text_indopak_nastaleeq ?? word.text_indopak ?? word.text ?? "",
          uthmani: word.text_qpc_hafs ?? "",
          bangla: word.translation?.text ?? "",
          transliteration: word.transliteration?.text ?? "",
        })),
      })),
      nextPage: data.pagination?.next_page ?? null,
      totalVerses: data.pagination?.total_records ?? 0,
    };
    return NextResponse.json(body);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not load verses" }, { status: 502 });
  }
}
