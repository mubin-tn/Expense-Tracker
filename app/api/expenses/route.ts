import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { parseExpense } from "@/lib/expense-input";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const expenses = await prisma.expense.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  return NextResponse.json(expenses);
}

export async function POST(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const data = parseExpense(await req.json());
  if (!data) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const expense = await prisma.expense.create({ data: { ...data, userId } });
  return NextResponse.json(expense, { status: 201 });
}
