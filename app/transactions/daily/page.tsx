"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useData } from "../../components/DataProvider";
import Pagination from "../../components/Pagination";
import { money, paginate } from "../../lib/utils";
import { netClass, signed, totalsOf, useTransactionFilters } from "../TransactionFilters";

/** Local calendar day as yyyy-mm-dd (sorts correctly as text). */
const dayKey = (value: string) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const dayLabel = (key: string) => {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return {
    date: date.toLocaleDateString("en-GB"),
    weekday: date.toLocaleDateString("en-US", { weekday: "short" }),
  };
};

/** Money in / out per day for the filtered transactions, newest day first. */
export default function DailyTransactionsPage() {
  const { expenses } = useData();
  const { transactions, periodLabel, filterKey, showDay } = useTransactionFilters();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const days = useMemo(() => {
    const groups = new Map<string, typeof transactions>();
    for (const item of transactions) {
      const key = dayKey(item.createdAt);
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return Array.from(groups, ([key, rows]) => ({ key, count: rows.length, ...totalsOf(rows) }))
      .sort((a, b) => b.key.localeCompare(a.key));
  }, [transactions]);

  const totals = useMemo(() => totalsOf(transactions), [transactions]);
  const { rows: pagedDays, totalPages } = paginate(days, page, pageSize);
  const pageTotals = pagedDays.reduce(
    (sum, day) => ({ moneyIn: sum.moneyIn + day.moneyIn, moneyOut: sum.moneyOut + day.moneyOut, count: sum.count + day.count }),
    { moneyIn: 0, moneyOut: 0, count: 0 }
  );

  // A filter change goes back to the first page; never stay past the last page.
  useEffect(() => setPage(1), [filterKey]);
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  function openDay(key: string) {
    showDay(key);
    router.push("/transactions");
  }

  return (
    <section className="panel transactionsPanel">
      <div className="sectionHeader">
        <div>
          <h2>Day by day</h2>
          <p>Money in and out per day, using the same filters as All transactions. Tap a day to see its transactions.</p>
        </div>
      </div>
      <div className="loanSummaryCards transactionTotals">
        <div><span>Days with transactions ({periodLabel})</span><strong>{days.length}</strong></div>
        <div><span>Money in ({periodLabel})</span><strong className="moneyIn">{money(totals.moneyIn)}</strong></div>
        <div><span>Money out ({periodLabel})</span><strong className="moneyOut">{money(totals.moneyOut)}</strong></div>
        <div><span>Net balance ({periodLabel})</span><strong className={netClass(totals.net)}>{signed(totals.net)}</strong></div>
      </div>
      <div className="tableWrap">
        <table className="dailyTable">
          <thead>
            <tr>
              <th>Date</th>
              <th>Transactions</th>
              <th>Money In</th>
              <th>Money Out</th>
              <th>Net</th>
            </tr>
          </thead>
          <tbody>
            {pagedDays.map((day) => {
              const label = dayLabel(day.key);
              return (
                <tr key={day.key} className="dailyRow" onClick={() => openDay(day.key)} title="Show this day's transactions">
                  <td><strong>{label.date}</strong> <span className="dailyWeekday">{label.weekday}</span></td>
                  <td>{day.count}</td>
                  <td className="moneyIn">{day.moneyIn ? money(day.moneyIn) : ""}</td>
                  <td className="moneyOut">{day.moneyOut ? money(day.moneyOut) : ""}</td>
                  <td className={netClass(day.net)}>{signed(day.net)}</td>
                </tr>
              );
            })}
            {!days.length && (
              <tr><td colSpan={5} className="emptyLoanSummary">{expenses.length ? "No transactions match these filters" : "No transactions yet"}</td></tr>
            )}
          </tbody>
          {days.length > 0 && (
            <tfoot>
              <tr>
                <td>This page ({pagedDays.length} days)</td>
                <td>{pageTotals.count}</td>
                <td className="moneyIn">{money(pageTotals.moneyIn)}</td>
                <td className="moneyOut">{money(pageTotals.moneyOut)}</td>
                <td className={netClass(pageTotals.moneyIn - pageTotals.moneyOut)}>{signed(pageTotals.moneyIn - pageTotals.moneyOut)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <Pagination
        page={page}
        pageSize={pageSize}
        total={days.length}
        totalPages={totalPages}
        onChange={(next, size = pageSize) => { setPageSize(size); setPage(Math.max(1, Math.min(next, Math.ceil(days.length / size) || 1))); }}
      />
    </section>
  );
}
