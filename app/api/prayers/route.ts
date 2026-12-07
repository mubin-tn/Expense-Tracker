import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const dateParam = searchParams.get("date");

    if (dateParam) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
        return NextResponse.json({ error: "Invalid date" }, { status: 400 });
      }
      const date = new Date(`${dateParam}T12:00:00`);
      const record = await prisma.prayerRecord.findUnique({ where: { date } });
      return NextResponse.json(record);
    }

    const records = await prisma.prayerRecord.findMany({ orderBy: { date: "desc" } });
    return NextResponse.json(records);
  } catch (error) {
    console.error("Prayer GET failed:", error);
    return NextResponse.json({ error: "Prayer database unavailable" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const dateParam = String(body.date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    }

    const date = new Date(`${dateParam}T12:00:00`);
    const record = await prisma.prayerRecord.upsert({
      where: { date },
      update: {
        fajr: String(body.fajr ?? ""),
        dhuhr: String(body.dhuhr ?? ""),
        asr: String(body.asr ?? ""),
        maghrib: String(body.maghrib ?? ""),
        isha: String(body.isha ?? ""),
      },
      create: {
        date,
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
