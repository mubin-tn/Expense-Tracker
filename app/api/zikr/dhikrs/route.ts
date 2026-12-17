import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

/** Adds a zikr to the counter: { name, arabic?, target }. */
export async function POST(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim().slice(0, 80);
    const arabic = String(body.arabic ?? "").trim().slice(0, 200);
    const target = Math.trunc(Number(body.target));
    if (!name || !Number.isInteger(target) || target < 1 || target > 100000) {
      return NextResponse.json({ error: "Give a name and a target of at least 1" }, { status: 400 });
    }
    const last = await prisma.dhikr.findFirst({ where: { userId }, orderBy: { sortOrder: "desc" } });
    const dhikr = await prisma.dhikr.create({ data: { userId, name, arabic, target, sortOrder: (last?.sortOrder ?? 0) + 1 } });
    return NextResponse.json({ id: dhikr.id, name, arabic, target, archived: false });
  } catch (error) {
    console.error("Zikr add failed:", error);
    return NextResponse.json({ error: "Unable to add zikr" }, { status: 500 });
  }
}

/** Removes a zikr from the counter (archived, so past counts stay): ?id=. */
export async function DELETE(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const result = await prisma.dhikr.updateMany({ where: { id, userId }, data: { archived: true } });
  if (!result.count) return NextResponse.json({ error: "Zikr not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
