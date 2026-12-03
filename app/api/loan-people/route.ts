import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const people = await prisma.loanPerson.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(people);
}

export async function POST(req: Request) {
  const body = await req.json();
  const name = String(body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const person = await prisma.loanPerson.upsert({
    where: { name },
    update: {},
    create: { name },
  });
  return NextResponse.json(person, { status: 201 });
}
