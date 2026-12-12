import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

/** GET → { bank: [...], mfs: [...] }: the names users may add as accounts. */
export async function GET() {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const rows = await prisma.financialInstitution.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json({
    bank: rows.filter((row) => row.kind === "bank").map((row) => row.name),
    mfs: rows.filter((row) => row.kind === "mfs").map((row) => row.name),
  });
}
