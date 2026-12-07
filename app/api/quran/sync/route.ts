import { NextResponse } from "next/server";
import { syncQuranContent } from "@/lib/quran-sync";

// A first sync downloads ~250k rows; give it the longest Vercel allows.
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * Runs Quran Foundation Content Sync. Called weekly by Vercel Cron
 * (see vercel.json), which sends "Authorization: Bearer $CRON_SECRET".
 * Run it by hand with:
 *   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:5000/api/quran/sync
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const started = Date.now();
    const summary = await syncQuranContent();
    return NextResponse.json({ ok: true, seconds: Math.round((Date.now() - started) / 1000), ...summary });
  } catch (error) {
    console.error("Quran sync failed", error);
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
