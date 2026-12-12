/** Turns a submitted transaction form into Expense fields (shared by create and update). */
import { accountForType, MFS_TYPES, OPENING_BALANCE, TRANSFER_TYPES } from "@/app/lib/accounts";

// These types always use a category of the same name.
const FIXED_CATEGORY_TYPES = ["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned", "Cash Withdraw", "Cash Deposit", "Bank to Bank Transfer", ...MFS_TYPES, OPENING_BALANCE];
// Money In / Money Out mean income and spending. Transfers between your own
// accounts (TRANSFER_TYPES: cash withdraw / deposit, bank and MFS moves) are neither.
const MONEY_IN_TYPES = ["Income", "Loan Taken", "Loan Returned"];
const MONEY_OUT_TYPES = ["Expense", "Loan Repayment", "Loan Given", "MFS Fee"];

export function parseExpense(body: Record<string, unknown>) {
  const title = String(body.title ?? "").trim();
  const amount = Number(body.amount);
  if (!title || !Number.isFinite(amount) || amount < 0) return null;

  const type = String(body.type ?? "Expense");
  return {
    title,
    amount,
    type,
    category: FIXED_CATEGORY_TYPES.includes(type) ? type : String(body.category ?? "Other Expense"),
    account: accountForType(type, String(body.account ?? "Cash")),
    moneyIn: !TRANSFER_TYPES.includes(type) && MONEY_IN_TYPES.includes(type) ? amount : 0,
    moneyOut: !TRANSFER_TYPES.includes(type) && MONEY_OUT_TYPES.includes(type) ? amount : 0,
    notes: String(body.notes ?? ""),
    person: String(body.person ?? ""),
    sourceBank: String(body.sourceBank ?? ""),
    destinationBank: String(body.destinationBank ?? ""),
    createdAt: body.date ? new Date(`${body.date}T12:00:00`) : new Date(),
  };
}
