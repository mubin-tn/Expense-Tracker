/**
 * Loan maths shared by the Loans page and the Balance Summary.
 *
 * Two sides per person:
 *   I owe     = borrowed − repaid    (Loan Taken − Loan Repayment)
 *   owes me   = lent − returned      (Loan Given − Loan Returned)
 * A negative side means more was paid back than borrowed: an overpayment,
 * which the other side now owes back. It is shown, never hidden.
 *
 * The two sides with the same person net off: if I owe Amir 1,500 and Amir
 * owes me 1,500, we are settled. Only the net is open (net worth is the same
 * either way; netting just stops one balance being counted on both sides).
 */
import type { Expense } from "./types";

export type LoanTotals = { taken: number; repaid: number; given: number; returned: number };
type DateRange = { start: Date | null; end: Date | null };

const KEY: Record<string, keyof LoanTotals> = {
  "Loan Taken": "taken",
  "Loan Repayment": "repaid",
  "Loan Given": "given",
  "Loan Returned": "returned",
};
export const isLoan = (type: string) => type in KEY;

/** The lender / borrower of a loan row (older rows without one use the description). */
export const personOf = (item: Pick<Expense, "person" | "title">) => (item.person || item.title || "Unknown").trim();

const empty = (): LoanTotals => ({ taken: 0, repaid: 0, given: 0, returned: 0 });
const owe = (totals: LoanTotals) => totals.taken - totals.repaid;
const owed = (totals: LoanTotals) => totals.given - totals.returned;

export type LoanStatus = "owe" | "owed" | "overpaidByMe" | "overpaidByThem" | "settled";

export type PersonLoan = {
  name: string;
  /** What was owed when the period began (everything before its start). */
  start: { owe: number; owed: number };
  /** Activity inside the period. */
  period: LoanTotals;
  /** Everything up to the end of the period. */
  total: LoanTotals;
  /** Now = start + period activity. Negative = overpaid. */
  owe: number;
  owed: number;
  status: LoanStatus;
  /** What is left to settle after netting both sides: at most one is above zero. */
  iMustPay: number;
  theyMustPay: number;
};

const CENT = 0.005;

/** One person's status from what each side still owes (negative = overpaid), after netting. */
export function loanStatus(oweNow: number, owedNow: number): LoanStatus {
  const net = owedNow - oweNow; // > 0: they must pay me; < 0: I must pay them
  if (Math.abs(net) < CENT) return "settled";
  if (net < 0) return oweNow > CENT ? "owe" : "overpaidByThem"; // they returned more than I lent
  return owedNow > CENT ? "owed" : "overpaidByMe"; // I repaid more than I borrowed
}

/**
 * Per-person loans for a period. Rows after `range.end` are ignored; rows
 * before `range.start` make up the starting balance.
 */
export function summarizeLoans(items: Expense[], range: DateRange = { start: null, end: null }): PersonLoan[] {
  const people = new Map<string, { before: LoanTotals; period: LoanTotals }>();
  for (const item of items) {
    const key = KEY[item.type];
    if (!key) continue;
    const date = new Date(item.createdAt);
    if (range.end && date > range.end) continue;
    const name = personOf(item);
    const row = people.get(name) ?? { before: empty(), period: empty() };
    (range.start && date < range.start ? row.before : row.period)[key] += item.amount;
    people.set(name, row);
  }
  return Array.from(people, ([name, { before, period }]) => {
    const total = { taken: before.taken + period.taken, repaid: before.repaid + period.repaid, given: before.given + period.given, returned: before.returned + period.returned };
    const oweNow = owe(total);
    const owedNow = owed(total);
    return {
      name,
      start: { owe: owe(before), owed: owed(before) },
      period,
      total,
      owe: oweNow,
      owed: owedNow,
      status: loanStatus(oweNow, owedNow),
      iMustPay: Math.max(0, oweNow - owedNow),
      theyMustPay: Math.max(0, owedNow - oweNow),
    };
  });
}

/**
 * Totals across people, each person already netted. An overpayment counts on
 * the other side (if I repaid too much, that person owes me the difference),
 * so it never cancels out another person's debt.
 */
export function loanTotals(people: PersonLoan[]) {
  const iOwe = people.reduce((sum, person) => sum + person.iMustPay, 0);
  const owedToMe = people.reduce((sum, person) => sum + person.theyMustPay, 0);
  return { iOwe, owedToMe, net: owedToMe - iOwe };
}

/** Largest open amount first, settled people last, then by name. */
export function byMostOwed(a: PersonLoan, b: PersonLoan) {
  const size = (person: PersonLoan) => person.iMustPay + person.theyMustPay;
  return size(b) - size(a) || a.name.localeCompare(b.name);
}
