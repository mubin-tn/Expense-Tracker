import { NextResponse } from "next/server";
import { BENGALI_TRANSLATIONS, quranGet, stripHtml } from "@/lib/quran";
import { hasSyncedQuran, versesFromDb, VERSES_PER_PAGE } from "@/lib/quran-store";
import type { QuranVersePage } from "@/app/lib/quran-types";

export const dynamic = "force-dynamic";

type ApiWord = {
  id: number;
  char_type_name: string;
  text?: string;
  text_indopak?: string;
  text_indopak_nastaleeq?: string;
  translation?: { text: string | null };
  transliteration?: { text: string | null };
};

type ApiVerse = {
  verse_key: string;
  verse_number: number;
  text_indopak_nastaleeq?: string;
  words: ApiWord[];
  translations?: { text: string }[];
};

type ApiResponse = {
  verses: ApiVerse[];
  pagination: { next_page: number | null; total_records: number };
};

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

  try {
    if (await hasSyncedQuran()) {
      return NextResponse.json(await versesFromDb(chapter, page, translation));
    }

    // Not synced yet: read live from the API.
    const data = await quranGet<ApiResponse>(`/verses/by_chapter/${chapter}`, {
      language: "bn", // word-by-word meanings in Bangla
      words: "true",
      word_fields: "text_indopak_nastaleeq,text_indopak",
      fields: "text_indopak_nastaleeq",
      translations: String(translation),
      per_page: String(VERSES_PER_PAGE),
      page: String(page),
    });

    const body: QuranVersePage = {
      verses: data.verses.map((verse) => ({
        key: verse.verse_key,
        number: verse.verse_number,
        arabic: verse.text_indopak_nastaleeq ?? "",
        translation: stripHtml(verse.translations?.[0]?.text ?? ""),
        words: verse.words.map((word) => ({
          id: word.id,
          type: word.char_type_name,
          arabic: word.text_indopak_nastaleeq ?? word.text_indopak ?? word.text ?? "",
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
