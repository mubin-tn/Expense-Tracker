"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useData } from "../../components/DataProvider";
import Pagination from "../../components/Pagination";
import { money, paginate } from "../../lib/utils";
import { netClass, signed, totalsOf, useTransactionFilters } from "../TransactionFilters";
import { ArrowGlyph, CalendarGlyph, ChartGlyph, StatSummary, StatTile } from "../../components/StatTile";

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
    <>
    <StatSummary title="Day by day" chip={periodLabel} columns={4}>
      <StatTile tone="indigo" icon={<CalendarGlyph />} label="Days with transactions" value={String(days.length)} />
      <StatTile tone="teal" icon={<ArrowGlyph down />} label="Money in" value={totals.moneyIn} />
      <StatTile tone="red" icon={<ArrowGlyph />} label="Money out" value={totals.moneyOut} />
      <StatTile tone="net" icon={<ChartGlyph />} label="Net balance" value={signed(totals.net)} highlight negative={totals.net < 0} />
    </StatSummary>
    <section className="panel bsTablePanel transactionsPanel">
      <h2>Money in and out per day <span>(tap a day to see its transactions)</span></h2>
      <div className="tableWrap">
        <table className="dailyTable cardTable">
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
                  <td className="cardTitle"><strong>{label.date}</strong> <span className="dailyWeekday">{label.weekday}</span></td>
                  <td data-label="Transactions"><span className="bsTag">{day.count}</span></td>
                  <td data-label="Money in" className="moneyIn">{day.moneyIn ? money(day.moneyIn) : ""}</td>
                  <td data-label="Money out" className="moneyOut">{day.moneyOut ? money(day.moneyOut) : ""}</td>
                  <td data-label="Net" className={netClass(day.net)}>{signed(day.net)}</td>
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
    </>
  );
}
