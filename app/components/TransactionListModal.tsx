"use client";

import { useMemo, useState } from "react";
import type { Expense } from "../lib/types";
import type { DateFilter } from "../lib/utils";
import { dateFilterRange, filterByDate, formatDate, money, PAGE_SIZES } from "../lib/utils";
import DateFilterControls from "./DateFilterControls";
import Modal, { stopPropagation } from "./Modal";
import { GearIcon } from "./Icons";
import Pagination, { usePagedRows } from "./Pagination";

type Direction = "in" | "out" | null;

type Props = {
  title: string;
  subtitle: string;
  transactions: Expense[];
  emptyText: string;
  onClose: () => void;
  /** Adds a ⚙ button with Type and Money in / out filters. */
  filterable?: boolean;
  /**
   * Whether a row is money in or out for this list. Defaults to the row's own
   * Money In / Money Out; a bank list passes one that also places transfers.
   */
  direction?: (item: Expense) => Direction;
};

const ALL = "All";
const DEFAULT_DATE_FILTER: DateFilter = { period: "currentMonth", from: "", to: "" };
const amountOf = (item: Expense) => item.moneyIn || item.moneyOut || item.amount;
const defaultDirection = (item: Expense): Direction => (item.moneyIn ? "in" : item.moneyOut ? "out" : null);

export default function TransactionListModal({ title, subtitle, transactions, emptyText, onClose, filterable = false, direction = defaultDirection }: Props) {
  const [showFilters, setShowFilters] = useState(false);
  const [typeFilter, setTypeFilter] = useState(ALL);
  const [moneyFilter, setMoneyFilter] = useState<typeof ALL | "in" | "out">(ALL);
  const [dateFilter, setDateFilter] = useState<DateFilter>(DEFAULT_DATE_FILTER);
  // Without the ⚙ filters (e.g. the Loans popup) every date is listed.
  const datedTransactions = useMemo(
    () => filterable ? filterByDate(transactions, dateFilter) : transactions,
    [transactions, dateFilter, filterable]
  );

  const types = useMemo(() => Array.from(new Set(transactions.map((item) => item.type))).sort(), [transactions]);
  const rows = useMemo(
    () => datedTransactions.filter((item) =>
      (typeFilter === ALL || item.type === typeFilter)
      && (moneyFilter === ALL || direction(item) === moneyFilter)
    ),
    [datedTransactions, typeFilter, moneyFilter, direction]
  );
  const hasFilters = typeFilter !== ALL || moneyFilter !== ALL || dateFilter.period !== DEFAULT_DATE_FILTER.period;
  const totals = rows.reduce((sum, item) => {
    const side = direction(item);
    if (side === "in") sum.moneyIn += amountOf(item);
    if (side === "out") sum.moneyOut += amountOf(item);
    return sum;
  }, { moneyIn: 0, moneyOut: 0 });
  const { pageRows, pagination } = usePagedRows(rows, `${typeFilter}|${moneyFilter}|${JSON.stringify(dateFilter)}`);

  return (
    <Modal onClose={onClose}>
      <div className="transactionDetailModal" onMouseDown={stopPropagation}>
        <div className="formHead">
          <div>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          <div className="modalHeadButtons">
            {filterable && (
              <button
                type="button"
                className={`modalFilterButton${showFilters ? " open" : ""}${hasFilters ? " hasDot" : ""}`}
                onClick={() => setShowFilters((value) => !value)}
                aria-label="Filters"
                aria-expanded={showFilters}
                title="Filters"
              >
                <GearIcon />
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="Close">×</button>
          </div>
        </div>
        {filterable && showFilters && (
          <div className="modalFilters">
            <DateFilterControls value={dateFilter} onChange={setDateFilter} />
            <label>
              Type
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value={ALL}>All</option>
                {types.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label>
              Money
              <select value={moneyFilter} onChange={(e) => setMoneyFilter(e.target.value as typeof moneyFilter)}>
                <option value={ALL}>All</option>
                <option value="in">Money in</option>
                <option value="out">Money out</option>
              </select>
            </label>
            {hasFilters && (
              <button type="button" className="secondaryButton" onClick={() => { setTypeFilter(ALL); setMoneyFilter(ALL); setDateFilter(DEFAULT_DATE_FILTER); }}>Clear</button>
            )}
          </div>
        )}
        {filterable && (
          <div className="modalTotals">
            <span>{rows.length} transactions · {dateFilterRange(dateFilter).label}</span>
            <span className="moneyIn">In {money(totals.moneyIn)}</span>
            <span className="moneyOut">Out {money(totals.moneyOut)}</span>
          </div>
        )}
        <div className="tableWrap">
          <table className="cardTable">
            <thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Money In</th><th>Money Out</th><th>Notes</th></tr></thead>
            <tbody>
              {pageRows.map((item) => {
                const side = direction(item);
                return (
                  <tr key={item.id}>
                    <td data-label="Date" className="cardDate">{formatDate(item.createdAt)}</td>
                    <td className="cardTitle">{item.title}</td>
                    <td data-label="Type">{item.type}</td>
                    <td data-label="Money in" className="moneyIn">{side === "in" ? money(amountOf(item)) : ""}</td>
                    <td data-label="Money out" className="moneyOut">{side === "out" ? money(amountOf(item)) : ""}</td>
                    <td data-label="Notes" className="cardWide">{item.notes}</td>
                  </tr>
                );
              })}
              {!rows.length && (
                <tr><td colSpan={6} className="emptyLoanSummary">{transactions.length ? "No transactions match these filters" : emptyText}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {rows.length > PAGE_SIZES[0] && <Pagination {...pagination} />}
      </div>
    </Modal>
  );
}
