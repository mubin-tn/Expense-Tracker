import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  return NextResponse.json(await prisma.loanPerson.findMany({ where: { userId }, orderBy: { name: "asc" } }));
}

export async function POST(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const body = await req.json();
  const name = String(body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const person = await prisma.loanPerson.upsert({
    where: { userId_name: { userId, name } },
    update: {},
    create: { name, userId },
  });
  return NextResponse.json(person, { status: 201 });
}

/** DELETE ?name=… removes the name from your list. Transactions that use it are kept. */
export async function DELETE(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const name = new URL(req.url).searchParams.get("name")?.trim();
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const { count } = await prisma.loanPerson.deleteMany({ where: { userId, name } });
  return NextResponse.json({ deleted: count });
}
