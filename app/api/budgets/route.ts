import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

/** GET → { "Food & Groceries": 10000, … }: your monthly limit per category. */
export async function GET() {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const rows = await prisma.budget.findMany({ where: { userId } });
  return NextResponse.json(Object.fromEntries(rows.map((row) => [row.category, row.amount])));
}

/**
 * PUT { "Food & Groceries": 10000, … } replaces all your budgets. A category
 * left out (or 0) has no budget.
 */
export async function PUT(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const body = (await req.json()) as Record<string, unknown>;
  const entries = Object.entries(body ?? {})
    .map(([category, amount]) => [category.trim(), Number(amount)] as const)
    .filter(([category, amount]) => category && Number.isFinite(amount) && amount > 0);

  await prisma.$transaction([
    prisma.budget.deleteMany({ where: { userId } }),
    prisma.budget.createMany({ data: entries.map(([category, amount]) => ({ userId, category, amount })) }),
  ]);
  return NextResponse.json(Object.fromEntries(entries));
}
