import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { CHOOSABLE_CATEGORIES } from "@/app/lib/utils";

/** The categories this user has hidden: { hidden: string[] }. */
export async function GET() {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;
  const row = await prisma.categoryPreference.findUnique({ where: { userId } });
  return NextResponse.json({ hidden: row?.hidden ?? [] });
}

/** Saves the hidden categories. At least one category must stay shown. */
export async function PUT(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;
  try {
    const body = await req.json();
    if (!Array.isArray(body.hidden)) return NextResponse.json({ error: "hidden must be a list" }, { status: 400 });
    const hidden = CHOOSABLE_CATEGORIES.filter((category) => body.hidden.includes(category));
    if (hidden.length === CHOOSABLE_CATEGORIES.length) {
      return NextResponse.json({ error: "Keep at least one category" }, { status: 400 });
    }
    await prisma.categoryPreference.upsert({ where: { userId }, create: { userId, hidden }, update: { hidden } });
    return NextResponse.json({ hidden });
  } catch (error) {
    console.error("Category preferences save failed:", error);
    return NextResponse.json({ error: "Unable to save categories" }, { status: 500 });
  }
}
