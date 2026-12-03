import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const banks = await prisma.bankAccount.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(banks);
}

export async function POST(req: Request) {
  const body = await req.json();
  const name = String(body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Bank name is required" }, { status: 400 });
  }

  const bank = await prisma.bankAccount.upsert({
    where: { name },
    update: {},
    create: { name },
  });
  return NextResponse.json(bank, { status: 201 });
}
