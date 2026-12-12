"use client";

import { useEffect, useMemo, useState } from "react";
import { useData } from "../components/DataProvider";
import ManageListModal from "../components/ManageListModal";
import Pagination from "../components/Pagination";
import TransactionListModal from "../components/TransactionListModal";
import { byNewest, LOAN_TYPES, money, paginate } from "../lib/utils";
import { ViewIcon } from "../components/Icons";
import { ArrowGlyph, ChartGlyph, CheckGlyph, StatSummary, StatTile } from "../components/StatTile";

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

  const owedByMe = loanSummary.reduce((sum, row) => sum + Math.max(0, row.owedByMe), 0);
  const owedToMe = loanSummary.reduce((sum, row) => sum + Math.max(0, row.owedToMe), 0);
  const netPosition = owedToMe - owedByMe;
  const openCount = loanSummary.filter((row) => row.owedByMe > 0 || row.owedToMe > 0).length;

  const totalOf = (type: string) => expenses.filter((item) => item.type === type).reduce((sum, item) => sum + item.amount, 0);

  const selectedTransactions = useMemo(
    () => selectedPerson ? loanExpenses.filter((item) => personOf(item) === selectedPerson).sort(byNewest) : [],
    [loanExpenses, selectedPerson]
  );

  return (
    <>
      <StatSummary title="Loans" chip="All time">
        <StatTile tone="red" icon={<ArrowGlyph down />} label="Total borrowed" value={totalOf("Loan Taken")} />
        <StatTile tone="teal" icon={<CheckGlyph />} label="Repaid by me" value={totalOf("Loan Repayment")} />
        <StatTile tone="red" icon={<ArrowGlyph down />} label="I still owe" value={owedByMe} />
        <StatTile tone="amber" icon={<ArrowGlyph />} label="Total lent" value={totalOf("Loan Given")} />
        <StatTile tone="teal" icon={<CheckGlyph />} label="Returned to me" value={totalOf("Loan Returned")} />
        <StatTile tone="net" icon={<ChartGlyph />} label="Net position" value={netPosition} highlight negative={netPosition < 0} />
      </StatSummary>

      <section className="controls bsToolbar">
        <span className="bsToolbarText"><strong>{loanSummary.length}</strong> people · <strong>{openCount}</strong> with open balances</span>
        <button className="secondaryButton bsToolbarAction" type="button" onClick={() => setShowPeopleForm(true)}>Manage lenders / borrowers</button>
      </section>

      <section className="panel bsTablePanel loansSummaryPanel">
        <h2>Lenders and borrowers</h2>
        <div className="tableWrap">
          <table className="cardTable">
            <thead><tr><th>Person</th><th>Loan Taken</th><th>Repaid</th><th>I Owe</th><th>Loan Given</th><th>Returned to Me</th><th>Owed to Me</th><th>Status</th><th>View</th></tr></thead>
            <tbody>
              {pagedRows.map((row) => {
                const status = row.owedByMe > 0 && row.owedToMe > 0 ? ["Both", "warn"] : row.owedByMe > 0 ? ["I owe", "negative"] : row.owedToMe > 0 ? ["Owes me", ""] : ["Settled", "neutral"];
                return (
                  <tr key={row.name}>
                    <td className="cardTitle"><span className="bsPerson"><i aria-hidden="true">{row.name.charAt(0).toUpperCase()}</i>{row.name}</span></td>
                    <td data-label="Loan taken">{money(row.taken)}</td>
                    <td data-label="Repaid">{money(row.repaid)}</td>
                    <td data-label="I owe" className="moneyOut">{row.owedByMe > 0 ? money(row.owedByMe) : "–"}</td>
                    <td data-label="Loan given">{money(row.given)}</td>
                    <td data-label="Returned to me">{money(row.returned)}</td>
                    <td data-label="Owed to me" className="moneyIn">{row.owedToMe > 0 ? money(row.owedToMe) : "–"}</td>
                    <td data-label="Status"><span className={`bsPill ${status[1]}`}>{status[0]}</span></td>
                    <td className="cardAction"><button type="button" className="viewTransactionsButton" onClick={() => setSelectedPerson(row.name)} aria-label={`View transactions with ${row.name}`} title="View transactions"><ViewIcon /></button></td>
                  </tr>
                );
              })}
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
