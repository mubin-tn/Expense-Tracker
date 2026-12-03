import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const title = String(body.title ?? "").trim();
  const amount = Number(body.amount);
  if (!title || !Number.isFinite(amount) || amount < 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const type = String(body.type ?? "Expense");
  const expense = await prisma.expense.update({
    where: { id: Number(id) },
    data: {
      title,
      amount,
      type,
      category: String(body.category ?? (["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned", "Cash Withdraw", "Cash Deposit", "Bank to Bank Transfer"].includes(type) ? type : "Other Expense")),
      account: String(body.account ?? "Cash"),
      moneyIn: ["Income", "Loan Taken", "Loan Returned", "Cash Deposit"].includes(type) ? amount : 0,
      moneyOut: ["Expense", "Loan Repayment", "Loan Given", "Cash Withdraw"].includes(type) ? amount : 0,
      notes: String(body.notes ?? ""),
      person: String(body.person ?? ""),
      sourceBank: String(body.sourceBank ?? ""),
      destinationBank: String(body.destinationBank ?? ""),
      createdAt: body.date ? new Date(`${body.date}T12:00:00`) : new Date(),
    },
  });
  return NextResponse.json(expense);
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.expense.delete({ where: { id: Number(id) } });
  return NextResponse.json({ ok: true });
}
