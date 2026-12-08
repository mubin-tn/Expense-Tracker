import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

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
    const record = await prisma.prayerRecord.upsert({
      where: { userId_date: { userId, date } },
      update: {
        fajr: String(body.fajr ?? ""),
        dhuhr: String(body.dhuhr ?? ""),
        asr: String(body.asr ?? ""),
        maghrib: String(body.maghrib ?? ""),
        isha: String(body.isha ?? ""),
      },
      create: {
        date,
        userId,
        fajr: String(body.fajr ?? ""),
        dhuhr: String(body.dhuhr ?? ""),
        asr: String(body.asr ?? ""),
        maghrib: String(body.maghrib ?? ""),
        isha: String(body.isha ?? ""),
      },
    });

    return NextResponse.json(record);
  } catch (error) {
    console.error("Prayer POST failed:", error);
    return NextResponse.json({ error: "Unable to save prayer record" }, { status: 500 });
  }
}
