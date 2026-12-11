"use client";

import { createContext, type ReactNode, useContext, useMemo, useState } from "react";
import { useData } from "../components/DataProvider";
import DateFilterControls from "../components/DateFilterControls";
import SettingsFab from "../components/SettingsFab";
import type { Expense } from "../lib/types";
import type { DateFilter } from "../lib/utils";
import { byNewest, categories, dateFilterRange, filterByDate, LOAN_TYPES, money } from "../lib/utils";

const ALL = "All";
const TYPES = ["Expense", "Income", ...LOAN_TYPES, "Cash Withdraw", "Cash Deposit", "Bank to Bank Transfer"];
const ACCOUNTS = ["Cash", "Bank"];
const DEFAULT_DATE_FILTER: DateFilter = { period: "currentMonth", from: "", to: "" };

/** Known values first, then any extra values found in the data. */
const optionsFrom = (known: string[], values: string[]) => Array.from(new Set([...known, ...values.filter(Boolean)]));

/** Sums the Money In / Money Out columns of the given rows. */
export const totalsOf = (rows: Expense[]) => {
  const moneyIn = rows.reduce((sum, item) => sum + (item.moneyIn || 0), 0);
  const moneyOut = rows.reduce((sum, item) => sum + (item.moneyOut || 0), 0);
  return { moneyIn, moneyOut, net: moneyIn - moneyOut };
};

export const signed = (value: number) => (value > 0 ? "+" : "") + money(value);
export const netClass = (value: number) => (value > 0 ? "moneyIn" : value < 0 ? "moneyOut" : "");

type FiltersValue = {
  /** Rows matching every filter, newest first. */
  transactions: Expense[];
  /** Readable name of the chosen period, e.g. "2026" or "Today, 09/12/2026". */
  periodLabel: string;
  hasFilters: boolean;
  /** Changes whenever any filter changes (lists use it to go back to page 1). */
  filterKey: string;
  /** Show only one day (used by the Daily tab to open a day in the list). */
  showDay: (day: string) => void;
};

const FiltersContext = createContext<FiltersValue | null>(null);

export function useTransactionFilters() {
  const value = useContext(FiltersContext);
  if (!value) throw new Error("useTransactionFilters must be used inside TransactionFiltersProvider");
  return value;
}

/** Filter state shared by the Transactions sub-tabs, plus the ⚙ Filters button. */
export default function TransactionFiltersProvider({ children }: { children: ReactNode }) {
  const { expenses } = useData();
  const [typeFilter, setTypeFilter] = useState(ALL);
  const [categoryFilter, setCategoryFilter] = useState(ALL);
  const [accountFilter, setAccountFilter] = useState(ALL);
  const [moneyFilter, setMoneyFilter] = useState<typeof ALL | "in" | "out">(ALL);
  const [dateFilter, setDateFilter] = useState<DateFilter>(DEFAULT_DATE_FILTER);

  const periodLabel = dateFilterRange(dateFilter).label;
  const periodTransactions = useMemo(() => filterByDate(expenses, dateFilter).sort(byNewest), [expenses, dateFilter]);
  const transactions = useMemo(
    () => periodTransactions.filter((item) =>
      (typeFilter === ALL || item.type === typeFilter)
      && (categoryFilter === ALL || item.category === categoryFilter)
      && (accountFilter === ALL || item.account === accountFilter)
      && (moneyFilter === ALL || (moneyFilter === "in" ? item.moneyIn > 0 : item.moneyOut > 0))
    ),
    [periodTransactions, typeFilter, categoryFilter, accountFilter, moneyFilter]
  );
  const filters = [
    { label: "Type", value: typeFilter, set: setTypeFilter, options: optionsFrom(TYPES, periodTransactions.map((item) => item.type)) },
    { label: "Category", value: categoryFilter, set: setCategoryFilter, options: optionsFrom(categories, periodTransactions.map((item) => item.category)) },
    { label: "Account", value: accountFilter, set: setAccountFilter, options: optionsFrom(ACCOUNTS, periodTransactions.map((item) => item.account)) },
  ];
  const hasFilters = typeFilter !== ALL || categoryFilter !== ALL || accountFilter !== ALL || moneyFilter !== ALL || dateFilter.period !== DEFAULT_DATE_FILTER.period;
  const filterKey = JSON.stringify([typeFilter, categoryFilter, accountFilter, moneyFilter, dateFilter]);

  function clearFilters() {
    setTypeFilter(ALL);
    setCategoryFilter(ALL);
    setAccountFilter(ALL);
    setMoneyFilter(ALL);
    setDateFilter(DEFAULT_DATE_FILTER);
  }

  const value: FiltersValue = {
    transactions,
    periodLabel,
    hasFilters,
    filterKey,
    showDay: (day) => setDateFilter({ period: "custom", from: day, to: day }),
  };

  return (
    <FiltersContext.Provider value={value}>
      {children}
      <SettingsFab title="Filters" active={hasFilters}>
        <DateFilterControls value={dateFilter} onChange={setDateFilter} />
        {filters.map((filter) => (
          <label key={filter.label}>
            {filter.label}
            <select value={filter.value} onChange={(e) => filter.set(e.target.value)}>
              <option value={ALL}>All</option>
              {filter.options.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
        ))}
        <label>
          Money
          <select value={moneyFilter} onChange={(e) => setMoneyFilter(e.target.value as typeof moneyFilter)}>
            <option value={ALL}>All</option>
            <option value="in">Money in</option>
            <option value="out">Money out</option>
          </select>
        </label>
        {hasFilters && (
          <button className="secondaryButton" type="button" onClick={clearFilters}>Clear filters</button>
        )}
      </SettingsFab>
    </FiltersContext.Provider>
  );
}
