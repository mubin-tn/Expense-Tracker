import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  return NextResponse.json(await prisma.bankAccount.findMany({ where: { userId }, orderBy: { name: "asc" } }));
}

export async function POST(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const body = await req.json();
  const name = String(body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Bank name is required" }, { status: 400 });
  }

  const bank = await prisma.bankAccount.upsert({
    where: { userId_name: { userId, name } },
    update: {},
    create: { name, userId },
  });
  return NextResponse.json(bank, { status: 201 });
}

/** DELETE ?name=… removes the name from your list. Transactions that use it are kept. */
export async function DELETE(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const name = new URL(req.url).searchParams.get("name")?.trim();
  if (!name) {
    return NextResponse.json({ error: "Bank name is required" }, { status: 400 });
  }

  const { count } = await prisma.bankAccount.deleteMany({ where: { userId, name } });
  return NextResponse.json({ deleted: count });
}
