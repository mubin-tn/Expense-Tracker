import { NextResponse } from "next/server";
import { quranGet } from "@/lib/quran";
import { tafsirFromDb } from "@/lib/quran-store";
import { BENGALI_TAFSIRS, type QuranTafsir } from "@/app/lib/quran-tafsirs";

type ApiResponse = { tafsir: { verses?: Record<string, unknown>; text?: string } };

const decodeEntities = (text: string) =>
  text
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** Tafsir HTML → plain paragraphs (rendered as text, never as HTML). */
function toParagraphs(html: string) {
  return html
    .replace(/<\s*(br|\/p|\/h\d|\/div|\/li)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .split(/\n+/)
    .map((line) => decodeEntities(line).replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Stored copy from Content Sync; null when not synced (or the database is unavailable). */
async function fromDb(tafsirId: number, chapter: number, verse: number) {
  try {
    return await tafsirFromDb(tafsirId, chapter, verse);
  } catch (error) {
    console.error(error);
    return null;
  }
}

/**
 * GET ?tafsir=165&key=67:12 → the chosen Bangla tafsir for that ayah.
 * Reads the synced copy in the database first, else the live API (cached).
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const tafsirId = Number(searchParams.get("tafsir"));
  const key = searchParams.get("key") ?? "";
  if (!BENGALI_TAFSIRS.some((t) => t.id === tafsirId)) {
    return NextResponse.json({ error: "Unknown tafsir" }, { status: 400 });
  }
  const match = /^(\d{1,3}):(\d{1,3})$/.exec(key);
  if (!match || Number(match[1]) < 1 || Number(match[1]) > 114 || Number(match[2]) < 1) {
    return NextResponse.json({ error: "Invalid ayah" }, { status: 400 });
  }

  const stored = await fromDb(tafsirId, Number(match[1]), Number(match[2]));
  if (stored) {
    const body: QuranTafsir = { tafsirId, key, verses: stored.verses, paragraphs: toParagraphs(stored.text) };
    return NextResponse.json(body, { headers: { "x-tafsir-source": "database" } });
  }

  try {
    const data = await quranGet<ApiResponse>(`/tafsirs/${tafsirId}/by_ayah/${key}`);
    const body: QuranTafsir = {
      tafsirId,
      key,
      verses: Object.keys(data.tafsir?.verses ?? {}),
      paragraphs: toParagraphs(data.tafsir?.text ?? ""),
    };
    return NextResponse.json(body, { headers: { "x-tafsir-source": "api" } });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not load tafsir" }, { status: 502 });
  }
}
