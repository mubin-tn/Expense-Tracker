import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { parseExpense } from "@/lib/expense-input";
import { prisma } from "@/lib/prisma";

const notFound = () => NextResponse.json({ error: "Transaction not found" }, { status: 404 });

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const data = parseExpense(await req.json());
  if (!data) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  // Scoped to the owner: another user's id updates nothing.
  const where = { id: Number((await params).id), userId };
  const { count } = await prisma.expense.updateMany({ where, data });
  if (!count) return notFound();
  return NextResponse.json(await prisma.expense.findFirst({ where }));
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const { count } = await prisma.expense.deleteMany({ where: { id: Number((await params).id), userId } });
  if (!count) return notFound();
  return NextResponse.json({ ok: true });
}
