import type { Expense } from "../lib/types";
import { formatDate } from "../lib/utils";

const COLUMNS: [string, (item: Expense) => string | number][] = [
  ["Date", (item) => formatDate(item.createdAt)],
  ["Description", (item) => item.title],
  ["Type", (item) => item.type],
  ["Category", (item) => item.category],
  ["Account", (item) => item.account],
  ["From", (item) => item.sourceBank ?? ""],
  ["To", (item) => item.destinationBank ?? ""],
  ["Lender / Borrower", (item) => item.person ?? ""],
  ["Amount", (item) => item.amount],
  ["Money In", (item) => item.moneyIn || ""],
  ["Money Out", (item) => item.moneyOut || ""],
  ["Notes", (item) => item.notes ?? ""],
];

const cell = (value: string | number) => {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Downloads the rows as a CSV file that Excel and Google Sheets open directly. */
export function downloadCsv(rows: Expense[], name: string) {
  const lines = [COLUMNS.map(([title]) => title), ...rows.map((item) => COLUMNS.map(([, value]) => value(item)))]
    .map((line) => line.map(cell).join(","));
  // The BOM makes Excel read the file as UTF-8 (Bangla text, ৳ etc.).
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: `${name}.csv` });
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
