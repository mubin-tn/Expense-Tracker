"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useData } from "../components/DataProvider";
import Pagination from "../components/Pagination";
import type { Expense } from "../lib/types";
import { formatDate, money, PAGE_SIZES, paginate } from "../lib/utils";
import { DeleteIcon, EditIcon } from "../components/Icons";
import ConfirmDialog from "../components/ConfirmDialog";
import { ArrowGlyph, ChartGlyph, ListGlyph, StatSummary, StatTile } from "../components/StatTile";
import { netClass, signed, totalsOf, useTransactionFilters } from "./TransactionFilters";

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
  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null);
  const [pageSize, setPageSize] = useState(10);
  const { transactions, periodLabel, filterKey } = useTransactionFilters();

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

  const { rows: pagedRows, totalPages } = paginate(transactions, page, pageSize);
  const filteredTotals = useMemo(() => totalsOf(transactions), [transactions]);
  const pageTotals = totalsOf(pagedRows);
  const scopeLabel = periodLabel;

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  // Changing a filter (here or on the other tab) jumps back to the first page.
  const lastFilterKey = useRef(filterKey);
  useEffect(() => {
    if (lastFilterKey.current === filterKey) return;
    lastFilterKey.current = filterKey;
    changePage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey]);

  function changePage(nextPage: number, size = pageSize) {
    const safePage = Math.max(1, Math.min(nextPage, Math.ceil(transactions.length / size) || 1));
    setPage(safePage);
    setPageSize(size);

    const params = new URLSearchParams(window.location.search);
    params.set("page", String(safePage));
    params.set("pageSize", String(size));
    window.history.pushState({}, "", `${window.location.pathname}?${params.toString()}`);
  }

  return (
    <>
    <StatSummary title="Transactions" chip={scopeLabel} columns={4}>
      <StatTile tone="indigo" icon={<ListGlyph />} label="Transactions" value={String(transactions.length)} />
      <StatTile tone="teal" icon={<ArrowGlyph down />} label="Money in" value={filteredTotals.moneyIn} />
      <StatTile tone="red" icon={<ArrowGlyph />} label="Money out" value={filteredTotals.moneyOut} />
      <StatTile tone="net" icon={<ChartGlyph />} label="Net balance" value={signed(filteredTotals.net)} highlight negative={filteredTotals.net < 0} />
    </StatSummary>
    <section className="panel bsTablePanel transactionsPanel">
      <h2>All transactions <span>({scopeLabel})</span></h2>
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
                <td><span className="bsTag">{item.type}</span></td>
                <td>{item.category}</td>
                <td>{item.account}</td>
                <td className="moneyIn">{item.moneyIn ? money(item.moneyIn) : ""}</td>
                <td className="moneyOut">{item.moneyOut ? money(item.moneyOut) : ""}</td>
                <td>{item.notes}</td>
                <td>
                  <div className="rowActions">
                    <button className="edit" onClick={() => openEdit(item)} aria-label="Edit transaction" title="Edit"><EditIcon /></button>
                    <button className="delete" onClick={() => setPendingDelete(item)} aria-label="Delete transaction" title="Delete"><DeleteIcon /></button>
                  </div>
                </td>
              </tr>
            ))}
            {!transactions.length && (
              <tr><td colSpan={9} className="emptyLoanSummary">{expenses.length ? "No transactions match these filters" : "No transactions yet"}</td></tr>
            )}
          </tbody>
          {transactions.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={5}>This page ({pagedRows.length} rows)</td>
                <td className="moneyIn">{money(pageTotals.moneyIn)}</td>
                <td className="moneyOut">{money(pageTotals.moneyOut)}</td>
                <td colSpan={2}>Net <span className={netClass(pageTotals.net)}>{signed(pageTotals.net)}</span></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <Pagination page={page} pageSize={pageSize} total={transactions.length} totalPages={totalPages} onChange={changePage} />
      {pendingDelete && (
        <ConfirmDialog
          title="Delete this transaction?"
          onConfirm={() => removeExpense(pendingDelete.id)}
          onClose={() => setPendingDelete(null)}
        >
          <div className="confirmItem">
            <strong>{pendingDelete.title}</strong>
            <span>
              {formatDate(pendingDelete.createdAt)} · {pendingDelete.type} · {pendingDelete.category}
            </span>
            <span className={pendingDelete.moneyIn ? "moneyIn" : "moneyOut"}>
              {money(pendingDelete.moneyIn || pendingDelete.moneyOut || pendingDelete.amount)}
            </span>
          </div>
          <p>This can’t be undone.</p>
        </ConfirmDialog>
      )}
    </section>
    </>
  );
}
