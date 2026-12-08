/** Turns a submitted transaction form into Expense fields (shared by create and update). */
const FIXED_CATEGORY_TYPES = ["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned", "Cash Withdraw", "Cash Deposit", "Bank to Bank Transfer"];
const MONEY_IN_TYPES = ["Income", "Loan Taken", "Loan Returned", "Cash Deposit"];
const MONEY_OUT_TYPES = ["Expense", "Loan Repayment", "Loan Given", "Cash Withdraw"];

export function parseExpense(body: Record<string, unknown>) {
  const title = String(body.title ?? "").trim();
  const amount = Number(body.amount);
  if (!title || !Number.isFinite(amount) || amount < 0) return null;

  const type = String(body.type ?? "Expense");
  return {
    title,
    amount,
    type,
    category: String(body.category ?? (FIXED_CATEGORY_TYPES.includes(type) ? type : "Other Expense")),
    account: String(body.account ?? "Cash"),
    moneyIn: MONEY_IN_TYPES.includes(type) ? amount : 0,
    moneyOut: MONEY_OUT_TYPES.includes(type) ? amount : 0,
    notes: String(body.notes ?? ""),
    person: String(body.person ?? ""),
    sourceBank: String(body.sourceBank ?? ""),
    destinationBank: String(body.destinationBank ?? ""),
    createdAt: body.date ? new Date(`${body.date}T12:00:00`) : new Date(),
  };
}
