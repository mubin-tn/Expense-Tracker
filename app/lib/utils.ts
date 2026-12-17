import type { Expense, PeriodOption } from "./types";

/** All categories, A–Z (sorted below so new ones can be added anywhere). */
export const categories = [
  "Salary",
  "Business Income",
  "Gift Received",
  "Other Income",
  "Food & Groceries",
  "Rent / Housing",
  "Utilities (Electric, Water, Internet)",
  "Transport / Fuel",
  "Phone",
  "Health",
  "Education",
  "Clothing",
  "Shopping",
  "Entertainment",
  "Family & Gifts",
  "Bank Fees",
  "Loan Interest",
  "Loan Taken",
  "Loan Repayment",
  "Loan Given",
  "Loan Returned",
  "Cash Withdraw",
  "Cash Deposit",
  "Bank to Bank Transfer",
  "MFS to Bank",
  "MFS to Cash",
  "MFS to MFS",
  "MFS Fee",
  "Cash to MFS",
  "Bank to MFS",
  "Opening Balance",
  "Personal Expenses",
  "Reserve",
  "Personal Fooding",
  "Other Expense",
].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));

export const LOAN_TYPES = ["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned"];
export const INCOME_TYPES = ["Income", "Loan Taken", "Loan Returned"];
export const EXPENSE_TYPES = ["Expense", "Loan Repayment", "Loan Given", "MFS Fee"];

export const INCOME_CATEGORIES = ["Salary", "Business Income", "Gift Received", "Other Income"];
// Categories that belong to one fixed type (loans, transfers…), except MFS Fee, which is real spending.
const NOT_SPENDING = ["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned", "Cash Withdraw", "Cash Deposit",
  "Bank to Bank Transfer", "MFS to Bank", "MFS to Cash", "MFS to MFS", "Cash to MFS", "Bank to MFS", "Opening Balance"];
/** Categories you can spend in (and set a budget for). */
export const SPENDING_CATEGORIES = categories.filter((category) => !INCOME_CATEGORIES.includes(category) && !NOT_SPENDING.includes(category));
/**
 * Categories a user can show or hide. Loans, transfers, MFS Fee and Opening
 * Balance are left out: their type sets them, so they never appear in the list.
 */
export const CHOOSABLE_CATEGORIES = categories.filter((category) => !NOT_SPENDING.includes(category) && category !== "MFS Fee");
/** The category a new transaction starts with: Other Expense, or the first one still shown. */
export const startingCategory = (hidden: string[]) =>
  !hidden.includes("Other Expense") ? "Other Expense" : CHOOSABLE_CATEGORIES.find((category) => !hidden.includes(category)) ?? "Other Expense";

export const getLocalDateString = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const money = (value: number) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const formatDate = (value: string) => new Date(value).toLocaleDateString("en-GB");

export const byNewest = (a: Expense, b: Expense) =>
  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

export const periodOptions: { value: PeriodOption; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "currentMonth", label: "Current month" },
  { value: "lastMonth", label: "Last month" },
  { value: "last2Months", label: "Last 2 months" },
  { value: "last6Months", label: "Last 6 months" },
  { value: "lastQuarter", label: "Last quarter" },
  { value: "currentQuarter", label: "Current quarter" },
  { value: "lastYear", label: "Last year" },
  { value: "currentYear", label: "Current year" },
];

export const getPeriodRange = (period: PeriodOption, referenceYear = new Date().getFullYear()) => {
  const now = new Date();
  const year = period === "currentYear" ? referenceYear : now.getFullYear();
  const month = now.getMonth();

  if (period === "today") {
    const start = new Date(now.getFullYear(), month, now.getDate());
    const end = new Date(now.getFullYear(), month, now.getDate(), 23, 59, 59, 999);
    return { start, end, label: `Today, ${start.toLocaleDateString("en-GB")}` };
  }
  if (period === "lastMonth") {
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);
    return { start, end, label: start.toLocaleDateString("en-US", { month: "long", year: "numeric" }) };
  }
  if (period === "last2Months") {
    const start = new Date(year, month - 2, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);
    return { start, end, label: "Last 2 months" };
  }
  if (period === "last6Months") {
    const start = new Date(year, month - 6, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);
    return { start, end, label: "Last 6 months" };
  }
  if (period === "lastQuarter" || period === "currentQuarter") {
    const currentQuarterStart = Math.floor(month / 3) * 3;
    const quarterStartMonth = period === "currentQuarter" ? currentQuarterStart : currentQuarterStart - 3;
    const start = new Date(year, quarterStartMonth, 1);
    const end = period === "currentQuarter"
      ? new Date(year, quarterStartMonth + 3, 0, 23, 59, 59, 999)
      : new Date(year, currentQuarterStart, 0, 23, 59, 59, 999);
    const quarter = Math.floor(start.getMonth() / 3) + 1;
    return { start, end, label: `Q${quarter} ${start.getFullYear()}` };
  }
  if (period === "lastYear") {
    return {
      start: new Date(year - 1, 0, 1),
      end: new Date(year - 1, 11, 31, 23, 59, 59, 999),
      label: String(year - 1),
    };
  }
  if (period === "currentMonth") {
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
    return { start, end, label: start.toLocaleDateString("en-US", { month: "long", year: "numeric" }) };
  }

  return {
    start: new Date(year, 0, 1),
    end: new Date(year, 11, 31, 23, 59, 59, 999),
    label: String(year),
  };
};

/** Expenses inside the chosen period. "currentYear" uses selectedYear. */
export const filterByPeriod = (expenses: Expense[], period: PeriodOption, selectedYear = new Date().getFullYear()) => {
  const range = getPeriodRange(period);
  return expenses.filter((item) => {
    const date = new Date(item.createdAt);
    if (period === "currentYear") return date.getFullYear() === selectedYear;
    return date >= range.start && date <= range.end;
  });
};

/** A period from periodOptions, or "custom" with yyyy-mm-dd bounds (either may be empty). */
export type DateFilter = { period: PeriodOption | "custom"; from: string; to: string };

/** yyyy-mm-dd → local Date at the start (or end) of that day. */
const dayBoundary = (value: string, end = false) => {
  const [year, month, day] = value.split("-").map(Number);
  return end ? new Date(year, month - 1, day, 23, 59, 59, 999) : new Date(year, month - 1, day);
};
const shortDate = (value: string) => dayBoundary(value).toLocaleDateString("en-GB");

/** Start/end (null = open) and a display label for a DateFilter. */
export const dateFilterRange = ({ period, from, to }: DateFilter) => {
  if (period !== "custom") return getPeriodRange(period);
  const label = from && to ? `${shortDate(from)} – ${shortDate(to)}`
    : from ? `from ${shortDate(from)}`
    : to ? `until ${shortDate(to)}`
    : "all dates";
  return { start: from ? dayBoundary(from) : null, end: to ? dayBoundary(to, true) : null, label };
};

/** Rows whose createdAt falls inside the DateFilter. */
export const filterByDate = <T extends { createdAt: string }>(rows: T[], filter: DateFilter) => {
  const { start, end } = dateFilterRange(filter);
  return rows.filter((item) => {
    const date = new Date(item.createdAt);
    return (!start || date >= start) && (!end || date <= end);
  });
};

export const PAGE_SIZES = [10, 25, 50, 100];

export const paginate = <T,>(rows: T[], page: number, pageSize: number) => ({
  totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
  rows: rows.slice((page - 1) * pageSize, page * pageSize),
});
