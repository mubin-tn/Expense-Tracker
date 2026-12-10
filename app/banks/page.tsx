"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Expense } from "../lib/types";
import { useData } from "../components/DataProvider";
import ManageListModal from "../components/ManageListModal";
import Pagination from "../components/Pagination";
import TransactionListModal from "../components/TransactionListModal";
import { byNewest, filterByPeriod, money, paginate } from "../lib/utils";
import { ViewIcon } from "../components/Icons";

export default function BanksPage() {
  const { expenses, bankAccounts, addBank, removeBank } = useData();
  const [selectedBank, setSelectedBank] = useState("All Banks");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showBankForm, setShowBankForm] = useState(false);
  const [detailBank, setDetailBank] = useState<string | null>(null);

  // Bank totals cover the current calendar year.
  const yearExpenses = useMemo(() => filterByPeriod(expenses, "currentYear"), [expenses]);

  const bankSummary = useMemo(() => {
    return bankAccounts.map((bankName) => {
      let moneyIn = 0;
      let moneyOut = 0;

      for (const item of yearExpenses) {
        if (item.type === "Bank to Bank Transfer") {
          if (item.destinationBank === bankName) moneyIn += item.amount;
          if (item.sourceBank === bankName) moneyOut += item.amount;
          continue;
        }
        if (item.type === "Cash Withdraw") {
          if (item.sourceBank === bankName) moneyOut += item.amount;
          continue;
        }
        if (item.type === "Cash Deposit") {
          if (item.destinationBank === bankName) moneyIn += item.amount;
          continue;
        }
        if (item.account === "Bank" && item.moneyIn) moneyIn += item.moneyIn;
        if (item.account === "Bank" && item.moneyOut) moneyOut += item.moneyOut;
      }

      return { name: bankName, moneyIn, moneyOut, net: moneyIn - moneyOut };
    }).filter((row) => selectedBank === "All Banks" || row.name === selectedBank);
  }, [bankAccounts, yearExpenses, selectedBank]);

  const { rows: pagedRows, totalPages } = paginate(bankSummary, page, pageSize);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  function changePage(nextPage: number, size = pageSize) {
    setPage(Math.max(1, Math.min(nextPage, Math.ceil(bankSummary.length / size) || 1)));
    setPageSize(size);
  }

  const detailTransactions = useMemo(
    () => detailBank
      ? expenses
          .filter((item) => item.destinationBank === detailBank || item.sourceBank === detailBank || (item.account === "Bank" && !item.destinationBank && !item.sourceBank))
          .sort(byNewest)
      : [],
    [expenses, detailBank]
  );

  // In / out from the chosen bank's side: a transfer is "in" for the receiving bank.
  const bankDirection = useCallback((item: Expense) => {
    if (item.type === "Bank to Bank Transfer") {
      if (item.destinationBank === detailBank) return "in";
      if (item.sourceBank === detailBank) return "out";
      return null;
    }
    if (item.type === "Cash Withdraw") return "out";
    if (item.type === "Cash Deposit") return "in";
    return item.moneyIn ? "in" : item.moneyOut ? "out" : null;
  }, [detailBank]);

  return (
    <>
      <section className="panel banksSummaryPanel">
        <div className="sectionHeader banksHeader">
          <div>
            <h2>Banks Summary</h2>
            <p>Money movement grouped by bank account.</p>
          </div>
          <div className="bankHeaderActions">
            <label>
              Choose bank
              <select value={selectedBank} onChange={(e) => setSelectedBank(e.target.value)}>
                <option>All Banks</option>
                {bankAccounts.map((bank) => <option key={bank}>{bank}</option>)}
              </select>
            </label>
            <button className="secondaryButton" type="button" onClick={() => setShowBankForm(true)}>Manage banks</button>
          </div>
        </div>
        <div className="tableWrap">
          <table>
            <thead><tr><th>Bank</th><th>Money In</th><th>Money Out</th><th>Net Movement</th><th>View</th></tr></thead>
            <tbody>
              {pagedRows.map((row) => (
                <tr key={row.name}>
                  <td><strong>{row.name}</strong></td>
                  <td className="moneyIn">{money(row.moneyIn)}</td>
                  <td className="moneyOut">{money(row.moneyOut)}</td>
                  <td>{money(row.net)}</td>
                  <td><button type="button" className="viewTransactionsButton" onClick={() => setDetailBank(row.name)} aria-label={`View ${row.name} transactions`} title="View transactions"><ViewIcon /></button></td>
                </tr>
              ))}
              {!bankSummary.length && <tr><td colSpan={5} className="emptyLoanSummary">No bank accounts yet</td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={pageSize} total={bankSummary.length} totalPages={totalPages} onChange={changePage} />
      </section>

      {showBankForm && (
        <ManageListModal
          className="peopleForm bankForm"
          listClassName="existingPeople existingBanks"
          title="Manage Bank Accounts"
          inputLabel="Add new bank account"
          placeholder="Enter a bank name"
          submitLabel="Add bank"
          listTitle="Existing bank accounts"
          emptyText="No bank accounts added yet"
          removeLabel="Remove bank account"
          items={bankAccounts}
          onAdd={addBank}
          removeTitle="Delete this bank account?"
          onRemove={removeBank}
          onClose={() => setShowBankForm(false)}
        />
      )}

      {detailBank && (
        <TransactionListModal
          title="Bank transactions"
          subtitle={detailBank}
          transactions={detailTransactions}
          emptyText="No transactions for this bank"
          filterable
          direction={bankDirection}
          onClose={() => setDetailBank(null)}
        />
      )}
    </>
  );
}
