"use client";

import { useEffect, useMemo, useState } from "react";
import { useData } from "../components/DataProvider";
import Pagination from "../components/Pagination";
import { byNewest, categories, filterByPeriod, formatDate, LOAN_TYPES, money, PAGE_SIZES, paginate } from "../lib/utils";

const ALL = "All";
const TYPES = ["Expense", "Income", ...LOAN_TYPES, "Cash Withdraw", "Cash Deposit", "Bank to Bank Transfer"];
const ACCOUNTS = ["Cash", "Bank"];

/** Known values first, then any extra values found in the data. */
const optionsFrom = (known: string[], values: string[]) => Array.from(new Set([...known, ...values.filter(Boolean)]));

function readPaginationFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const page = Number(params.get("page"));
  const size = Number(params.get("pageSize"));
  return {
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: PAGE_SIZES.includes(size) ? size : 10,
  };
}

export default function TransactionsPage() {
  const { expenses, openEdit, removeExpense } = useData();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [typeFilter, setTypeFilter] = useState(ALL);
  const [categoryFilter, setCategoryFilter] = useState(ALL);
  const [accountFilter, setAccountFilter] = useState(ALL);

  // Keep page / pageSize in the URL so back/forward and reloads work.
  useEffect(() => {
    const sync = () => {
      const fromUrl = readPaginationFromUrl();
      setPage(fromUrl.page);
      setPageSize(fromUrl.pageSize);
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  // Shows the current calendar year, newest first.
  const yearTransactions = useMemo(() => filterByPeriod(expenses, "thisYear").sort(byNewest), [expenses]);
  const transactions = useMemo(
    () => yearTransactions.filter((item) =>
      (typeFilter === ALL || item.type === typeFilter)
      && (categoryFilter === ALL || item.category === categoryFilter)
      && (accountFilter === ALL || item.account === accountFilter)
    ),
    [yearTransactions, typeFilter, categoryFilter, accountFilter]
  );
  const filters = [
    { label: "Type", value: typeFilter, set: setTypeFilter, options: optionsFrom(TYPES, yearTransactions.map((item) => item.type)) },
    { label: "Category", value: categoryFilter, set: setCategoryFilter, options: optionsFrom(categories, yearTransactions.map((item) => item.category)) },
    { label: "Account", value: accountFilter, set: setAccountFilter, options: optionsFrom(ACCOUNTS, yearTransactions.map((item) => item.account)) },
  ];
  const hasFilters = typeFilter !== ALL || categoryFilter !== ALL || accountFilter !== ALL;
  const { rows: pagedRows, totalPages } = paginate(transactions, page, pageSize);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  function changePage(nextPage: number, size = pageSize) {
    const safePage = Math.max(1, Math.min(nextPage, Math.ceil(transactions.length / size) || 1));
    setPage(safePage);
    setPageSize(size);

    const params = new URLSearchParams(window.location.search);
    params.set("page", String(safePage));
    params.set("pageSize", String(size));
    window.history.pushState({}, "", `${window.location.pathname}?${params.toString()}`);
  }

  // Changing a filter jumps back to the first page.
  function changeFilter(set: (value: string) => void, value: string) {
    set(value);
    changePage(1);
  }

  function clearFilters() {
    setTypeFilter(ALL);
    setCategoryFilter(ALL);
    setAccountFilter(ALL);
    changePage(1);
  }

  return (
    <section className="panel transactionsPanel">
      <div className="sectionHeader">
        <div>
          <h2>Transactions</h2>
          <p>One row per money movement. Fill yellow columns only. Use Data.</p>
        </div>
        <div className="bankHeaderActions transactionFilters">
          {filters.map((filter) => (
            <label key={filter.label}>
              {filter.label}
              <select value={filter.value} onChange={(e) => changeFilter(filter.set, e.target.value)}>
                <option value={ALL}>All</option>
                {filter.options.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>
          ))}
          {hasFilters && (
            <button className="secondaryButton" type="button" onClick={clearFilters}>Clear filters</button>
          )}
        </div>
      </div>
      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Type</th>
              <th>Category</th>
              <th>Account</th>
              <th>Money In</th>
              <th>Money Out</th>
              <th>Notes</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((item) => (
              <tr key={item.id}>
                <td>{formatDate(item.createdAt)}</td>
                <td>{item.title}</td>
                <td>{item.type}</td>
                <td>{item.category}</td>
                <td>{item.account}</td>
                <td className="moneyIn">{item.moneyIn ? money(item.moneyIn) : ""}</td>
                <td className="moneyOut">{item.moneyOut ? money(item.moneyOut) : ""}</td>
                <td>{item.notes}</td>
                <td>
                  <div className="rowActions">
                    <button className="edit" onClick={() => openEdit(item)} aria-label="Edit transaction">Edit</button>
                    <button className="delete" onClick={() => removeExpense(item.id)} aria-label="Delete transaction">×</button>
                  </div>
                </td>
              </tr>
            ))}
            {!transactions.length && (
              <tr><td colSpan={9} className="emptyLoanSummary">{hasFilters ? "No transactions match these filters" : "No transactions yet"}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageSize={pageSize} total={transactions.length} totalPages={totalPages} onChange={changePage} />
    </section>
  );
}
