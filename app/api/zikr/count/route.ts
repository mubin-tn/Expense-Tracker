import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { DAY, dayDate } from "../shared";

/** Adds taps (or takes some away) for one zikr on one day: { dhikrId, date, delta }. */
export async function POST(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  try {
    const body = await req.json();
    const dhikrId = Number(body.dhikrId);
    const delta = Math.trunc(Number(body.delta));
    const day = String(body.date ?? "");
    if (!DAY.test(day) || !Number.isInteger(dhikrId) || !Number.isFinite(delta) || Math.abs(delta) > 100000) {
      return NextResponse.json({ error: "Invalid count" }, { status: 400 });
    }
    const dhikr = await prisma.dhikr.findFirst({ where: { id: dhikrId, userId } });
    if (!dhikr) return NextResponse.json({ error: "Zikr not found" }, { status: 404 });

    const date = dayDate(day);
    const key = { userId_dhikrId_date: { userId, dhikrId, date } };
    let row = await prisma.dhikrCount.upsert({
      where: key,
      create: { userId, dhikrId, date, count: Math.max(0, delta) },
      update: { count: { increment: delta } },
    });
    if (row.count < 0) row = await prisma.dhikrCount.update({ where: key, data: { count: 0 } });
    return NextResponse.json({ count: row.count });
  } catch (error) {
    console.error("Zikr count failed:", error);
    return NextResponse.json({ error: "Unable to save count" }, { status: 500 });
  }
}
