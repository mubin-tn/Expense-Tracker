"use client";

import { useEffect, useMemo, useState } from "react";
import { useData } from "../components/DataProvider";
import ManageListModal from "../components/ManageListModal";
import Pagination from "../components/Pagination";
import TransactionListModal from "../components/TransactionListModal";
import type { DateFilter } from "../lib/utils";
import { byNewest, dateFilterRange, LOAN_TYPES, money, paginate } from "../lib/utils";
import DateFilterControls from "../components/DateFilterControls";
import { ViewIcon } from "../components/Icons";
import { ArrowGlyph, ChartGlyph, CheckGlyph, StatSummary, StatTile } from "../components/StatTile";

const personOf = (item: { person?: string; title: string }) => (item.person || item.title || "Unknown").trim();

export default function LoansPage() {
  const { expenses, loanPeople, addPerson, removePerson } = useData();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showPeopleForm, setShowPeopleForm] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  // Borrowed / repaid / lent / returned cover this period; what is still owed is all time.
  const [period, setPeriod] = useState<DateFilter>({ period: "currentMonth", from: "", to: "" });
  const range = useMemo(() => dateFilterRange(period), [period]);
  const inPeriod = (value: string) => {
    const date = new Date(value);
    return (!range.start || date >= range.start) && (!range.end || date <= range.end);
  };

  const loanExpenses = useMemo(() => expenses.filter((item) => LOAN_TYPES.includes(item.type)), [expenses]);

  const loanSummary = useMemo(() => {
    const empty = { taken: 0, repaid: 0, given: 0, returned: 0 };
    const people = new Map<string, { name: string; period: typeof empty; allTime: typeof empty }>();
    for (const item of loanExpenses) {
      const name = personOf(item);
      const row = people.get(name) ?? { name, period: { ...empty }, allTime: { ...empty } };
      const key = ({ "Loan Taken": "taken", "Loan Repayment": "repaid", "Loan Given": "given", "Loan Returned": "returned" } as const)[item.type as "Loan Taken"];
      if (key) {
        row.allTime[key] += item.amount;
        if (inPeriod(item.createdAt)) row.period[key] += item.amount;
      }
      people.set(name, row);
    }
    return Array.from(people.values()).map((row) => ({
      name: row.name,
      ...row.period,
      owedByMe: row.allTime.taken - row.allTime.repaid,
      owedToMe: row.allTime.given - row.allTime.returned,
    })).sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loanExpenses, range]);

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

  const totalOf = (type: string) => expenses
    .filter((item) => item.type === type && inPeriod(item.createdAt))
    .reduce((sum, item) => sum + item.amount, 0);

  const selectedTransactions = useMemo(
    () => selectedPerson ? loanExpenses.filter((item) => personOf(item) === selectedPerson).sort(byNewest) : [],
    [loanExpenses, selectedPerson]
  );

  return (
    <>
      <StatSummary title="Loans" chip={`${range.label} · still owed: all time`}>
        <StatTile tone="red" icon={<ArrowGlyph down />} label="Borrowed" value={totalOf("Loan Taken")} />
        <StatTile tone="teal" icon={<CheckGlyph />} label="Repaid by me" value={totalOf("Loan Repayment")} />
        <StatTile tone="red" icon={<ArrowGlyph down />} label="I still owe" value={owedByMe} />
        <StatTile tone="amber" icon={<ArrowGlyph />} label="Lent" value={totalOf("Loan Given")} />
        <StatTile tone="teal" icon={<CheckGlyph />} label="Returned to me" value={totalOf("Loan Returned")} />
        <StatTile tone="net" icon={<ChartGlyph />} label="Net position" value={netPosition} highlight negative={netPosition < 0} />
      </StatSummary>

      <section className="controls bsToolbar">
        <DateFilterControls value={period} onChange={(next) => { setPeriod(next); setPage(1); }} />
        <span className="bsToolbarText"><strong>{loanSummary.length}</strong> people · <strong>{openCount}</strong> with open balances</span>
        <button className="secondaryButton bsToolbarAction" type="button" onClick={() => setShowPeopleForm(true)}>Manage lenders / borrowers</button>
      </section>

      <section className="panel bsTablePanel loansSummaryPanel">
        <h2>Lenders and borrowers <span>({range.label}; I owe / owed to me: all time)</span></h2>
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
