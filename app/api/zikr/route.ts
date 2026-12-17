import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { DEFAULT_DHIKRS } from "@/app/lib/zikr";
import { DAY, dayDate, dayOf } from "./shared";

/** Everything the Zikr page needs: the zikr list, daily counts and adhkar since `from`. */
export async function GET(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  try {
    const from = new URL(req.url).searchParams.get("from") ?? "";
    if (!DAY.test(from)) return NextResponse.json({ error: "Invalid from date" }, { status: 400 });
    const since = dayDate(from);

    // First visit: start with the usual zikr.
    if (!(await prisma.dhikr.count({ where: { userId } }))) {
      await prisma.dhikr.createMany({ data: DEFAULT_DHIKRS.map((item, index) => ({ ...item, sortOrder: index, userId })) });
    }

    const [dhikrs, counts, adhkar] = await Promise.all([
      prisma.dhikr.findMany({ where: { userId }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
      prisma.dhikrCount.findMany({ where: { userId, date: { gte: since } } }),
      prisma.adhkarDay.findMany({ where: { userId, date: { gte: since } } }),
    ]);

    return NextResponse.json({
      dhikrs: dhikrs.map(({ id, name, arabic, target, archived }) => ({ id, name, arabic, target, archived })),
      counts: counts.map((row) => ({ dhikrId: row.dhikrId, date: dayOf(row.date), count: row.count })),
      adhkar: adhkar.map((row) => ({ date: dayOf(row.date), morning: row.morning, evening: row.evening })),
    });
  } catch (error) {
    console.error("Zikr GET failed:", error);
    return NextResponse.json({ error: "Zikr data unavailable" }, { status: 500 });
  }
}
