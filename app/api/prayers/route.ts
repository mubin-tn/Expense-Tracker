import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

const RECITATIONS = ["yasin", "rahman", "waqiah", "mulk", "others", "no", "na"];

/**
 * Recitation list from the request: undefined when left out (keep what is saved),
 * null when invalid. "No" / "N/A" must be the only value.
 */
function parseRecitation(value: unknown): string[] | null | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((key) => !RECITATIONS.includes(key))) return null;
  const picked = RECITATIONS.filter((key) => value.includes(key));
  const none = picked.filter((key) => key === "no" || key === "na");
  if (none.length && picked.length > 1) return null;
  return picked;
}

export async function GET(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  try {
    const { searchParams } = new URL(req.url);
    const dateParam = searchParams.get("date");

    if (dateParam) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
        return NextResponse.json({ error: "Invalid date" }, { status: 400 });
      }
      const date = new Date(`${dateParam}T12:00:00`);
      const record = await prisma.prayerRecord.findUnique({ where: { userId_date: { userId, date } } });
      return NextResponse.json(record);
    }

    const records = await prisma.prayerRecord.findMany({ where: { userId }, orderBy: { date: "desc" } });
    return NextResponse.json(records);
  } catch (error) {
    console.error("Prayer GET failed:", error);
    return NextResponse.json({ error: "Prayer database unavailable" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  try {
    const body = await req.json();
    const dateParam = String(body.date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    }

    const date = new Date(`${dateParam}T12:00:00`);
    const recitation = parseRecitation(body.recitation);
    if (recitation === null) {
      return NextResponse.json({ error: "No or N/A can't be combined with other recitations" }, { status: 400 });
    }
    const kahf = body.kahf === undefined ? undefined : String(body.kahf);
    if (kahf !== undefined && !["", "yes", "no"].includes(kahf)) {
      return NextResponse.json({ error: "Al-Kahf must be yes, no or empty" }, { status: 400 });
    }
    const record = await prisma.prayerRecord.upsert({
      where: { userId_date: { userId, date } },
      update: {
        fajr: String(body.fajr ?? ""),
        dhuhr: String(body.dhuhr ?? ""),
        asr: String(body.asr ?? ""),
        maghrib: String(body.maghrib ?? ""),
        isha: String(body.isha ?? ""),
        ...(recitation && { recitation }),
        ...(kahf !== undefined && { kahf }),
      },
      create: {
        date,
        userId,
        fajr: String(body.fajr ?? ""),
        dhuhr: String(body.dhuhr ?? ""),
        asr: String(body.asr ?? ""),
        maghrib: String(body.maghrib ?? ""),
        isha: String(body.isha ?? ""),
        recitation: recitation ?? [],
        kahf: kahf ?? "",
      },
    });

    return NextResponse.json(record);
  } catch (error) {
    console.error("Prayer POST failed:", error);
    return NextResponse.json({ error: "Unable to save prayer record" }, { status: 500 });
  }
}
