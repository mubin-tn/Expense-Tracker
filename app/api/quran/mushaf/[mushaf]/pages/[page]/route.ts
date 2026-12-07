import { NextResponse } from "next/server";
import { getMushafPage, isMushafId } from "@/lib/quran-mushaf";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ mushaf: string; page: string }> }) {
  const { mushaf, page } = await params;
  const mushafId = Number(mushaf);
  const pageNumber = Number(page);
  if (!isMushafId(mushafId) || !Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 700) {
    return NextResponse.json({ error: "Invalid mushaf or page" }, { status: 400 });
  }
  try {
    const result = await getMushafPage(mushafId, pageNumber);
    if (!result) return NextResponse.json({ error: "Page not found" }, { status: 404 });
    return NextResponse.json(result);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not load page" }, { status: 502 });
  }
}
