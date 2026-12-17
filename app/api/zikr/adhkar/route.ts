import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { ADHKAR_KEYS } from "@/app/lib/zikr";
import { DAY, dayDate, dayOf } from "../shared";

const clean = (value: unknown) =>
  Array.isArray(value) ? ADHKAR_KEYS.filter((key) => value.includes(key)) : undefined;

/** Saves the ticked morning and/or evening adhkar of a day: { date, morning?, evening? }. */
export async function POST(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  try {
    const body = await req.json();
    const day = String(body.date ?? "");
    if (!DAY.test(day)) return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    const morning = clean(body.morning);
    const evening = clean(body.evening);
    const date = dayDate(day);
    const row = await prisma.adhkarDay.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, morning: morning ?? [], evening: evening ?? [] },
      update: { ...(morning && { morning }), ...(evening && { evening }) },
    });
    return NextResponse.json({ date: dayOf(row.date), morning: row.morning, evening: row.evening });
  } catch (error) {
    console.error("Adhkar save failed:", error);
    return NextResponse.json({ error: "Unable to save adhkar" }, { status: 500 });
  }
}
