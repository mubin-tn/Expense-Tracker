import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

/** Bank accounts and mobile banking (MFS) wallets share this list. */
const kindOf = (value: unknown) => (value === "mfs" ? "mfs" : "bank");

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

  // Only names from the admin-maintained list, so there are no typos or duplicates.
  const kind = kindOf(body.kind);
  const listed = await prisma.financialInstitution.findUnique({ where: { kind_name: { kind, name } } });
  if (!listed) {
    return NextResponse.json({ error: `Choose a ${kind === "mfs" ? "wallet" : "bank"} from the list` }, { status: 400 });
  }

  const bank = await prisma.bankAccount.upsert({
    where: { userId_name: { userId, name } },
    update: {},
    create: { name, userId, kind },
  });
  return NextResponse.json(bank, { status: 201 });
}

/**
 * PATCH { name, kind } makes that bank (or wallet) the default of its kind;
 * { name: "", kind } clears the default.
 */
export async function PATCH(req: Request) {
  const userId = await requireUser();
  if (userId instanceof NextResponse) return userId;

  const body = await req.json();
  const name = String(body.name ?? "").trim();
  const kind = kindOf(body.kind);
  await prisma.$transaction([
    prisma.bankAccount.updateMany({ where: { userId, kind, isDefault: true }, data: { isDefault: false } }),
    ...(name ? [prisma.bankAccount.updateMany({ where: { userId, kind, name }, data: { isDefault: true } })] : []),
  ]);
  return NextResponse.json({ defaultBank: name });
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
