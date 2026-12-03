import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const expenses = await prisma.expense.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(expenses);
}

export async function POST(req: Request) {
  const body = await req.json();
  const title = String(body.title ?? "").trim();
  const n = Number(body.amount);
  if (!title || !Number.isFinite(n) || n < 0) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const type = String(body.type ?? "Expense");
  const expense = await prisma.expense.create({
    data: {
      title,
      amount: n,
      type,
      category: String(body.category ?? (["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned", "Cash Withdraw", "Cash Deposit", "Bank to Bank Transfer"].includes(type) ? type : "Other Expense")),
      account: String(body.account ?? "Cash"),
      moneyIn: ["Income", "Loan Taken", "Loan Returned", "Cash Deposit"].includes(type) ? n : 0,
      moneyOut: ["Expense", "Loan Repayment", "Loan Given", "Cash Withdraw"].includes(type) ? n : 0,
      notes: String(body.notes ?? ""),
      person: String(body.person ?? ""),
      sourceBank: String(body.sourceBank ?? ""),
      destinationBank: String(body.destinationBank ?? ""),
      createdAt: body.date ? new Date(`${body.date}T12:00:00`) : new Date(),
    },
  });
  return NextResponse.json(expense, { status: 201 });
}
