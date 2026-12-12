/**
 * Where money lives (cash, bank accounts, mobile banking wallets) and how each
 * transaction type moves it. Shared by the form, the balances and the Banks page.
 */
import type { Expense } from "./types";

export type AccountKind = "cash" | "bank" | "mfs";

export const MOBILE_BANKING = "Mobile Banking";
/** The Account field's value for each kind. */
export const ACCOUNT_NAMES: Record<AccountKind, string> = { cash: "Cash", bank: "Bank", mfs: MOBILE_BANKING };
export const kindOfAccount = (account: string): AccountKind =>
  account === "Bank" ? "bank" : account === MOBILE_BANKING ? "mfs" : "cash";

/**
 * Transfers move money between your own accounts: no income or expense.
 * The bank or wallet sent from is stored in sourceBank, the one received
 * into in destinationBank.
 */
export const TRANSFERS: Record<string, { from: AccountKind; to: AccountKind }> = {
  "Cash Withdraw": { from: "bank", to: "cash" },
  "Cash Deposit": { from: "cash", to: "bank" },
  "Bank to Bank Transfer": { from: "bank", to: "bank" },
  "MFS to Bank": { from: "mfs", to: "bank" },
  "MFS to Cash": { from: "mfs", to: "cash" },
  "MFS to MFS": { from: "mfs", to: "mfs" },
  "Cash to MFS": { from: "cash", to: "mfs" },
  "Bank to MFS": { from: "bank", to: "mfs" },
};
export const TRANSFER_TYPES = Object.keys(TRANSFERS);

/** Charge taken by a mobile banking service; paid from a wallet. */
export const MFS_FEE = "MFS Fee";
export const MFS_TYPES = ["MFS to Bank", "MFS to Cash", "MFS to MFS", "Cash to MFS", "Bank to MFS", MFS_FEE];

/**
 * Money an account already held when you started tracking it. Adds to that
 * account's balance but is not income.
 */
export const OPENING_BALANCE = "Opening Balance";

const INCOME = ["Income", "Loan Taken", "Loan Returned"];
const EXPENSE = ["Expense", "Loan Repayment", "Loan Given", MFS_FEE];

/** The account a transaction is filed under: a transfer's first non-cash side. */
export function accountForType(type: string, current: string) {
  if (type === MFS_FEE) return MOBILE_BANKING;
  const transfer = TRANSFERS[type];
  if (!transfer) return current;
  return ACCOUNT_NAMES[transfer.from !== "cash" ? transfer.from : transfer.to];
}

/** How one transaction changes your cash, bank and mobile banking balances. */
export function balanceEffect(item: Pick<Expense, "type" | "account" | "amount">): Record<AccountKind, number> {
  const effect = { cash: 0, bank: 0, mfs: 0 };
  const transfer = TRANSFERS[item.type];
  if (transfer) {
    effect[transfer.from] -= item.amount;
    effect[transfer.to] += item.amount;
    return effect;
  }
  const kind = item.type === MFS_FEE ? "mfs" : kindOfAccount(item.account);
  if (item.type === OPENING_BALANCE) effect[kind] += item.amount;
  if (INCOME.includes(item.type)) effect[kind] += item.amount;
  if (EXPENSE.includes(item.type)) effect[kind] -= item.amount;
  return effect;
}

/**
 * Whether a transaction is money in or out of one named bank or wallet, or
 * null when it doesn't touch it. Older rows saved without a bank name count
 * for every account of their kind.
 */
export function flowFor(item: Expense, name: string, kind: AccountKind): "in" | "out" | null {
  const transfer = TRANSFERS[item.type];
  if (transfer) {
    if (transfer.from === kind && item.sourceBank === name) return "out";
    if (transfer.to === kind && item.destinationBank === name) return "in";
    return null;
  }
  const itemKind = item.type === MFS_FEE ? "mfs" : kindOfAccount(item.account);
  if (itemKind !== kind) return null;
  const named = item.destinationBank || item.sourceBank;
  if (named && named !== name) return null;
  if (item.type === OPENING_BALANCE) return "in";
  return item.moneyIn ? "in" : item.moneyOut ? "out" : null;
}

/** "DBBL → Cash" for a transfer; null for anything else. */
export function transferRoute(item: Pick<Expense, "type" | "sourceBank" | "destinationBank">) {
  const transfer = TRANSFERS[item.type];
  if (!transfer) return null;
  const side = (kind: AccountKind, name?: string) => (kind === "cash" ? "Cash" : name || ACCOUNT_NAMES[kind]);
  return `${side(transfer.from, item.sourceBank)} → ${side(transfer.to, item.destinationBank)}`;
}
