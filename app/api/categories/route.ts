import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

// Categories are a shared list (not per user), but still need a signed-in user.
export async function GET() {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(categories);
}

export async function POST(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const body = await req.json();
  const name = String(body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Category name is required" }, { status: 400 });
  }

  const category = await prisma.category.upsert({
    where: { name },
    update: {},
    create: { name },
  });
  return NextResponse.json(category, { status: 201 });
}
