"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Expense } from "../lib/types";
import { useData } from "../components/DataProvider";
import ManageListModal from "../components/ManageListModal";
import Pagination from "../components/Pagination";
import TransactionListModal from "../components/TransactionListModal";
import { byNewest, money, paginate } from "../lib/utils";
import { flowFor } from "../lib/accounts";
import { ViewIcon } from "../components/Icons";
import { ArrowGlyph, BankGlyph, ChartGlyph, PhoneGlyph, StatSummary, StatTile } from "../components/StatTile";

type Kind = "bank" | "mfs";
type AccountRef = { name: string; kind: Kind };

const ALL = "All accounts";
const kindName: Record<Kind, string> = { bank: "Bank", mfs: "MFS" };

/** Bank accounts and mobile banking (MFS) wallets, with money in and out of each. */
export default function BanksPage() {
  const {
    expenses, institutions,
    bankAccounts, defaultBank, setDefaultBank, addBank, removeBank,
    mfsAccounts, defaultMfs, setDefaultMfs, addMfs, removeMfs,
  } = useData();
  const [selected, setSelected] = useState(ALL);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [manage, setManage] = useState<Kind | null>(null);
  const [detail, setDetail] = useState<AccountRef | null>(null);

  const accounts = useMemo<AccountRef[]>(() => [
    ...bankAccounts.map((name) => ({ name, kind: "bank" as const })),
    ...mfsAccounts.map((name) => ({ name, kind: "mfs" as const })),
  ], [bankAccounts, mfsAccounts]);

  // One "now" per data load, so the memo below isn't recomputed every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [expenses]);
  const yearStart = useMemo(() => new Date(now.getFullYear(), 0, 1), [now]);

  const summary = useMemo(() => accounts
    .filter((account) => selected === ALL || account.name === selected)
    .map((account) => {
      let moneyIn = 0;
      let moneyOut = 0;
      let balance = 0;
      // Balance: everything ever recorded up to today. In / out: this year only.
      for (const item of expenses) {
        const flow = flowFor(item, account.name, account.kind);
        if (!flow || new Date(item.createdAt) > now) continue;
        balance += flow === "in" ? item.amount : -item.amount;
        if (new Date(item.createdAt) < yearStart) continue;
        if (flow === "in") moneyIn += item.amount;
        else moneyOut += item.amount;
      }
      return { ...account, moneyIn, moneyOut, net: moneyIn - moneyOut, balance };
    }), [accounts, expenses, selected, now, yearStart]);

  const { rows: pagedRows, totalPages } = paginate(summary, page, pageSize);
  const totals = summary.reduce(
    (sum, row) => ({
      moneyIn: sum.moneyIn + row.moneyIn,
      moneyOut: sum.moneyOut + row.moneyOut,
      net: sum.net + row.net,
      bank: sum.bank + (row.kind === "bank" ? row.balance : 0),
      mfs: sum.mfs + (row.kind === "mfs" ? row.balance : 0),
    }),
    { moneyIn: 0, moneyOut: 0, net: 0, bank: 0, mfs: 0 }
  );
  const year = new Date().getFullYear();

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  function changePage(nextPage: number, size = pageSize) {
    setPage(Math.max(1, Math.min(nextPage, Math.ceil(summary.length / size) || 1)));
    setPageSize(size);
  }

  const detailTransactions = useMemo(
    () => detail ? expenses.filter((item) => flowFor(item, detail.name, detail.kind) !== null).sort(byNewest) : [],
    [expenses, detail]
  );

  // In / out from the chosen account's side: a transfer is "in" for the receiving one.
  const detailDirection = useCallback(
    (item: Expense) => (detail ? flowFor(item, detail.name, detail.kind) : null),
    [detail]
  );

  return (
    <>
      <StatSummary title="Banks & MFS" chip={`Balances up to today · in / out ${year}`} columns={5}>
        <StatTile tone="blue" icon={<BankGlyph />} label={`Bank balance (${bankAccounts.length})`} value={totals.bank} />
        <StatTile tone="pink" icon={<PhoneGlyph />} label={`MFS balance (${mfsAccounts.length})`} value={totals.mfs} />
        <StatTile tone="teal" icon={<ArrowGlyph down />} label={`Money in (${year})`} value={totals.moneyIn} />
        <StatTile tone="red" icon={<ArrowGlyph />} label={`Money out (${year})`} value={totals.moneyOut} />
        <StatTile tone="net" icon={<ChartGlyph />} label={`Net movement (${year})`} value={totals.net} highlight negative={totals.net < 0} />
      </StatSummary>

      <section className="controls bsToolbar">
        <label>
          Choose account
          <select value={selected} onChange={(e) => { setSelected(e.target.value); setPage(1); }}>
            <option>{ALL}</option>
            {bankAccounts.length > 0 && <optgroup label="Banks">{bankAccounts.map((name) => <option key={name}>{name}</option>)}</optgroup>}
            {mfsAccounts.length > 0 && <optgroup label="MFS wallets">{mfsAccounts.map((name) => <option key={name}>{name}</option>)}</optgroup>}
          </select>
        </label>
        <button className="secondaryButton bsToolbarAction" type="button" onClick={() => setManage("bank")}>Manage banks</button>
        <button className="secondaryButton" type="button" onClick={() => setManage("mfs")}>Manage MFS wallets</button>
      </section>

      <section className="panel bsTablePanel banksSummaryPanel">
        <h2>Balances and money movement by account</h2>
        <div className="tableWrap">
          <table className="cardTable">
            <thead><tr><th>Account</th><th>Kind</th><th>Balance</th><th>Money In ({year})</th><th>Money Out ({year})</th><th>Net Movement</th><th>View</th></tr></thead>
            <tbody>
              {pagedRows.map((row) => (
                <tr key={`${row.kind}:${row.name}`}>
                  <td className="cardTitle">
                    <span className={`bsPerson ${row.kind === "mfs" ? "wallet" : "bank"}`}>
                      <i aria-hidden="true">{row.kind === "mfs" ? <PhoneGlyph /> : <BankGlyph />}</i>{row.name}
                    </span>
                  </td>
                  <td data-label="Kind"><span className="bsTag">{kindName[row.kind]}</span></td>
                  <td data-label="Balance" className={`accountBalance${row.balance < 0 ? " negative" : ""}`}>{money(row.balance)}</td>
                  <td data-label={`Money in (${year})`} className="moneyIn">{money(row.moneyIn)}</td>
                  <td data-label={`Money out (${year})`} className="moneyOut">{money(row.moneyOut)}</td>
                  <td data-label="Net movement"><span className={`bsPill${row.net < 0 ? " negative" : row.net === 0 ? " neutral" : ""}`}>{row.net > 0 ? "+" : ""}{money(row.net)}</span></td>
                  <td className="cardAction"><button type="button" className="viewTransactionsButton" onClick={() => setDetail({ name: row.name, kind: row.kind })} aria-label={`View ${row.name} transactions`} title="View transactions"><ViewIcon /></button></td>
                </tr>
              ))}
              {!summary.length && <tr><td colSpan={7} className="emptyLoanSummary">No bank accounts or MFS wallets yet</td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={pageSize} total={summary.length} totalPages={totalPages} onChange={changePage} />
      </section>

      {manage === "bank" && (
        <ManageListModal
          className="peopleForm bankForm"
          listClassName="existingPeople existingBanks"
          title="Manage Bank Accounts"
          inputLabel="Add new bank account"
          placeholder="Type to search, e.g. Dutch, BRAC, City"
          options={institutions.bank}
          submitLabel="Add bank"
          inputHint="Missing a bank? It has to be added to the list in the database first."
          listTitle="Existing bank accounts"
          emptyText="No bank accounts added yet"
          removeLabel="Remove bank account"
          items={bankAccounts}
          onAdd={addBank}
          removeTitle="Delete this bank account?"
          onRemove={removeBank}
          defaultItem={defaultBank}
          onSetDefault={setDefaultBank}
          onClose={() => setManage(null)}
        />
      )}

      {manage === "mfs" && (
        <ManageListModal
          className="peopleForm bankForm"
          listClassName="existingPeople existingBanks"
          title="Manage MFS Wallets"
          inputLabel="Add new MFS wallet"
          placeholder="Type to search, e.g. bKash, Nagad"
          options={institutions.mfs}
          submitLabel="Add wallet"
          inputHint="Missing a wallet? It has to be added to the list in the database first."
          listTitle="Existing MFS wallets"
          emptyText="No MFS wallets added yet"
          removeLabel="Remove MFS wallet"
          items={mfsAccounts}
          onAdd={addMfs}
          removeTitle="Delete this MFS wallet?"
          onRemove={removeMfs}
          defaultItem={defaultMfs}
          onSetDefault={setDefaultMfs}
          onClose={() => setManage(null)}
        />
      )}

      {detail && (
        <TransactionListModal
          title={detail.kind === "mfs" ? "MFS wallet transactions" : "Bank transactions"}
          subtitle={`${detail.name} · Balance ${money(summary.find((row) => row.name === detail.name)?.balance ?? 0)}`}
          transactions={detailTransactions}
          emptyText={`No transactions for this ${detail.kind === "mfs" ? "wallet" : "bank"}`}
          filterable
          direction={detailDirection}
          onClose={() => setDetail(null)}
        />
      )}
    </>
  );
}
