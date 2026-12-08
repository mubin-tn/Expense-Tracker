"use client";

import { useEffect, useMemo, useState } from "react";
import { useData } from "../components/DataProvider";
import ManageListModal from "../components/ManageListModal";
import Pagination from "../components/Pagination";
import TransactionListModal from "../components/TransactionListModal";
import { byNewest, LOAN_TYPES, money, paginate } from "../lib/utils";
import { ViewIcon } from "../components/Icons";

const personOf = (item: { person?: string; title: string }) => (item.person || item.title || "Unknown").trim();

export default function LoansPage() {
  const { expenses, loanPeople, addPerson, removePerson } = useData();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showPeopleForm, setShowPeopleForm] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);

  const loanExpenses = useMemo(() => expenses.filter((item) => LOAN_TYPES.includes(item.type)), [expenses]);

  const loanSummary = useMemo(() => {
    const people = new Map<string, { name: string; taken: number; repaid: number; given: number; returned: number }>();
    for (const item of loanExpenses) {
      const name = personOf(item);
      const row = people.get(name) ?? { name, taken: 0, repaid: 0, given: 0, returned: 0 };
      if (item.type === "Loan Taken") row.taken += item.amount;
      if (item.type === "Loan Repayment") row.repaid += item.amount;
      if (item.type === "Loan Given") row.given += item.amount;
      if (item.type === "Loan Returned") row.returned += item.amount;
      people.set(name, row);
    }
    return Array.from(people.values()).map((row) => ({
      ...row,
      owedByMe: row.taken - row.repaid,
      owedToMe: row.given - row.returned,
    })).sort((a, b) => a.name.localeCompare(b.name));
  }, [loanExpenses]);

  const { rows: pagedRows, totalPages } = paginate(loanSummary, page, pageSize);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  function changePage(nextPage: number, size = pageSize) {
    setPage(Math.max(1, Math.min(nextPage, Math.ceil(loanSummary.length / size) || 1)));
    setPageSize(size);
  }

  const totalOf = (type: string) => expenses.filter((item) => item.type === type).reduce((sum, item) => sum + item.amount, 0);

  const selectedTransactions = useMemo(
    () => selectedPerson ? loanExpenses.filter((item) => personOf(item) === selectedPerson).sort(byNewest) : [],
    [loanExpenses, selectedPerson]
  );

  return (
    <>
      <section className="panel loansSummaryPanel">
        <div className="sectionHeader loanHeader">
          <div>
            <h2>Loans Summary</h2>
            <p>Borrowed and lent amounts grouped by lender or borrower.</p>
          </div>
          <div className="summaryHeaderActions">
            <button className="secondaryButton" type="button" onClick={() => setShowPeopleForm(true)}>Manage lenders / borrowers</button>
          </div>
        </div>
        <div className="loanSummaryCards">
          <div><span>Total borrowed</span><strong>{money(totalOf("Loan Taken"))}</strong></div>
          <div><span>Loan repayments</span><strong>{money(totalOf("Loan Repayment"))}</strong></div>
          <div><span>Total lent</span><strong>{money(totalOf("Loan Given"))}</strong></div>
          <div><span>Amounts returned</span><strong>{money(totalOf("Loan Returned"))}</strong></div>
        </div>
        <div className="tableWrap">
          <table>
            <thead><tr><th>Person</th><th>Loan Taken</th><th>Repaid</th><th>I Owe</th><th>Loan Given</th><th>Returned to Me</th><th>Owed to Me</th><th>Status</th><th>View</th></tr></thead>
            <tbody>
              {pagedRows.map((row) => (
                <tr key={row.name}>
                  <td><strong>{row.name}</strong></td>
                  <td>{money(row.taken)}</td>
                  <td>{money(row.repaid)}</td>
                  <td className="moneyOut">{row.owedByMe > 0 ? money(row.owedByMe) : "-"}</td>
                  <td>{money(row.given)}</td>
                  <td>{money(row.returned)}</td>
                  <td className="moneyIn">{row.owedToMe > 0 ? money(row.owedToMe) : "-"}</td>
                  <td>{row.owedByMe > 0 && row.owedToMe > 0 ? "Both" : row.owedByMe > 0 ? "I owe" : row.owedToMe > 0 ? "Owes me" : "Settled"}</td>
                  <td><button type="button" className="viewTransactionsButton" onClick={() => setSelectedPerson(row.name)} aria-label={`View transactions with ${row.name}`} title="View transactions"><ViewIcon /></button></td>
                </tr>
              ))}
              {!loanSummary.length && <tr><td colSpan={9} className="emptyLoanSummary">No loan transactions yet</td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={pageSize} total={loanSummary.length} totalPages={totalPages} onChange={changePage} />
      </section>

      {showPeopleForm && (
        <ManageListModal
          className="peopleForm"
          listClassName="existingPeople"
          title="Manage Lenders / Borrowers"
          inputLabel="Add new person"
          placeholder="Enter a name"
          submitLabel="Add person"
          listTitle="Existing people"
          emptyText="No people added yet"
          removeLabel="Remove person"
          items={loanPeople}
          onAdd={async (name) => {
            await addPerson(name);
            setShowPeopleForm(false);
          }}
          removeTitle="Delete this lender / borrower?"
          onRemove={removePerson}
          onClose={() => setShowPeopleForm(false)}
        />
      )}

      {selectedPerson && (
        <TransactionListModal
          title="Loan transactions"
          subtitle={selectedPerson}
          transactions={selectedTransactions}
          emptyText="No loan transactions for this person"
          onClose={() => setSelectedPerson(null)}
        />
      )}
    </>
  );
}
