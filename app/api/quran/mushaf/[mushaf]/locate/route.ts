import { NextResponse } from "next/server";
import { isMushafId, locateVerse } from "@/lib/quran-mushaf";

export const dynamic = "force-dynamic";

/** GET ?key=2:142 → { page } in the chosen layout. */
export async function GET(req: Request, { params }: { params: Promise<{ mushaf: string }> }) {
  const mushafId = Number((await params).mushaf);
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!isMushafId(mushafId) || !/^\d{1,3}:\d{1,3}$/.test(key)) {
    return NextResponse.json({ error: "Invalid mushaf or verse key" }, { status: 400 });
  }
  try {
    return NextResponse.json(await locateVerse(mushafId, key));
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not locate verse" }, { status: 502 });
  }
}
