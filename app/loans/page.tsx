"use client";

import { useEffect, useMemo, useState } from "react";
import { useData } from "../components/DataProvider";
import ManageListModal from "../components/ManageListModal";
import Pagination from "../components/Pagination";
import TransactionListModal from "../components/TransactionListModal";
import type { DateFilter } from "../lib/utils";
import { byNewest, dateFilterRange, money, paginate } from "../lib/utils";
import { byMostOwed, isLoan, loanTotals, personOf, summarizeLoans, type PersonLoan } from "../lib/loans";
import DateFilterControls from "../components/DateFilterControls";
import { ViewIcon } from "../components/Icons";
import { ArrowGlyph, ChartGlyph, CheckGlyph, StatSummary, StatTile } from "../components/StatTile";

/** The one-line answer for a person: who owes whom, and how much. */
function headline(row: PersonLoan): { text: string; tone: string } {
  switch (row.status) {
    case "owe": return { text: `You owe ${money(row.iMustPay)}`, tone: "negative" };
    case "owed": return { text: `Owes you ${money(row.theyMustPay)}`, tone: "" };
    case "overpaidByMe": return { text: `You overpaid ${money(row.theyMustPay)}`, tone: "warn" };
    case "overpaidByThem": return { text: `They overpaid ${money(row.iMustPay)}`, tone: "warn" };
    default: return { text: Math.abs(row.owe) > 0.005 ? "Settled · both sides even out" : "Settled", tone: "neutral" };
  }
}

/**
 * How much has been cleared so far, using the same netted amount as the
 * headline. Hidden once settled or overpaid: the headline says it all then.
 */
function progress(row: PersonLoan) {
  if (row.status !== "owe" && row.status !== "owed") return null;
  const of = row.total.taken + row.total.given;
  if (!of) return null;
  const cleared = Math.max(0, of - row.iMustPay - row.theyMustPay);
  const verb = !row.total.given ? "Repaid" : !row.total.taken ? "Returned" : "Cleared";
  return { percent: Math.min(100, (cleared / of) * 100), label: `${verb} ${money(cleared)} of ${money(of)}` };
}

/** A money cell; zero shows "–" on wide screens and is hidden on phone cards. */
function Amount({ label, value, className = "" }: { label: string; value: number; className?: string }) {
  const zero = Math.abs(value) < 0.005;
  const overpaid = value < -0.005;
  return (
    <td data-label={label} className={[className, zero && "zeroCell", overpaid && "overpaid"].filter(Boolean).join(" ")}>
      {zero ? "–" : overpaid ? `${money(-value)} overpaid` : money(value)}
    </td>
  );
}

export default function LoansPage() {
  const { expenses, loanPeople, addPerson, removePerson, openAdd } = useData();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [hideSettled, setHideSettled] = useState(false);
  const [showPeopleForm, setShowPeopleForm] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  // Borrowed / repaid / lent / returned cover this period; balances are as of its end.
  const [period, setPeriod] = useState<DateFilter>({ period: "currentMonth", from: "", to: "" });
  const range = useMemo(() => dateFilterRange(period), [period]);

  const loanExpenses = useMemo(() => expenses.filter((item) => isLoan(item.type)), [expenses]);
  const people = useMemo(() => summarizeLoans(loanExpenses, range).sort(byMostOwed), [loanExpenses, range]);
  const shown = useMemo(() => hideSettled ? people.filter((row) => row.status !== "settled") : people, [people, hideSettled]);
  const totals = loanTotals(people);
  const openCount = people.filter((row) => row.status !== "settled").length;
  const periodSum = (key: keyof PersonLoan["period"]) => people.reduce((sum, row) => sum + row.period[key], 0);

  const { rows: pagedRows, totalPages } = paginate(shown, page, pageSize);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  function changePage(nextPage: number, size = pageSize) {
    setPage(Math.max(1, Math.min(nextPage, Math.ceil(shown.length / size) || 1)));
    setPageSize(size);
  }

  const selectedTransactions = useMemo(
    () => selectedPerson ? loanExpenses.filter((item) => personOf(item) === selectedPerson).sort(byNewest) : [],
    [loanExpenses, selectedPerson]
  );

  return (
    <>
      <StatSummary title="Loans" chip={`${range.label} · balances as of period end`}>
        <StatTile tone="red" icon={<ArrowGlyph down />} label="Borrowed" value={periodSum("taken")} />
        <StatTile tone="teal" icon={<CheckGlyph />} label="Repaid by me" value={periodSum("repaid")} />
        <StatTile tone="red" icon={<ArrowGlyph down />} label="I still owe" value={totals.iOwe} />
        <StatTile tone="amber" icon={<ArrowGlyph />} label="Lent" value={periodSum("given")} />
        <StatTile tone="teal" icon={<CheckGlyph />} label="Returned to me" value={periodSum("returned")} />
        <StatTile tone="net" icon={<ChartGlyph />} label="Net position" value={totals.net} highlight negative={totals.net < 0} />
      </StatSummary>

      <section className="controls bsToolbar">
        <DateFilterControls value={period} onChange={(next) => { setPeriod(next); setPage(1); }} />
        <span className="bsToolbarText"><strong>{people.length}</strong> people · <strong>{openCount}</strong> with open balances</span>
        <label className="bsToolbarCheck">
          <input type="checkbox" checked={hideSettled} onChange={(event) => { setHideSettled(event.target.checked); setPage(1); }} />
          Hide settled
        </label>
        <button className="secondaryButton bsToolbarAction" type="button" onClick={() => setShowPeopleForm(true)}>Manage lenders / borrowers</button>
      </section>

      <section className="panel bsTablePanel loansSummaryPanel">
        <h2>Lenders and borrowers <span>(activity: {range.label}; balances as of period end)</span></h2>
        <div className="tableWrap">
          <table className="cardTable loansTable">
            <thead>
              <tr className="groupHeader">
                <th rowSpan={2}>Person</th>
                <th colSpan={4} className="groupOwe">What I owe</th>
                <th colSpan={4} className="groupOwed">What they owe me</th>
                <th rowSpan={2}>Action</th>
              </tr>
              <tr>
                <th>At start</th><th>Borrowed</th><th>Repaid</th><th>Now</th>
                <th>At start</th><th>Lent</th><th>Returned</th><th>Now</th>
              </tr>
            </thead>
            <tbody>
              {pagedRows.map((row) => {
                const head = headline(row);
                const bar = progress(row);
                return (
                  <tr key={row.name}>
                    <td className="cardTitle loanPersonCell">
                      <div className="loanPersonHead">
                        <span className="bsPerson"><i aria-hidden="true">{row.name.charAt(0).toUpperCase()}</i>{row.name}</span>
                        <button type="button" className="viewTransactionsButton" onClick={() => setSelectedPerson(row.name)} aria-label={`View transactions with ${row.name}`} title="View transactions"><ViewIcon /></button>
                      </div>
                      <span className={`bsPill loanHeadline ${head.tone}`}>{head.text}</span>
                      {bar && (
                        <div className="loanProgress" title={bar.label}>
                          <div className="loanProgressTrack"><span style={{ width: `${bar.percent}%` }} /></div>
                          <small>{bar.label}</small>
                        </div>
                      )}
                    </td>
                    <Amount label="I owe at start" value={row.start.owe} />
                    <Amount label="Borrowed" value={row.period.taken} />
                    <Amount label="Repaid" value={row.period.repaid} />
                    <Amount label="I owe now" value={row.owe} className="moneyOut" />
                    <Amount label="Owed at start" value={row.start.owed} />
                    <Amount label="Lent" value={row.period.given} />
                    <Amount label="Returned" value={row.period.returned} />
                    <Amount label="Owed to me now" value={row.owed} className="moneyIn" />
                    <td className="cardAction loanActions">
                      {row.iMustPay > 0.005 && (
                        <button type="button" className="secondaryButton loanQuickAction" onClick={() => openAdd({ type: "Loan Repayment", person: row.name, amount: row.iMustPay.toFixed(2), title: `Repayment to ${row.name}` })}>
                          Record repayment
                        </button>
                      )}
                      {row.theyMustPay > 0.005 && (
                        <button type="button" className="secondaryButton loanQuickAction" onClick={() => openAdd({ type: "Loan Returned", person: row.name, amount: row.theyMustPay.toFixed(2), title: `Returned by ${row.name}` })}>
                          Record return
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!shown.length && (
                <tr><td colSpan={10} className="emptyLoanSummary">{people.length ? "Everyone is settled" : "No loan transactions yet"}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={pageSize} total={shown.length} totalPages={totalPages} onChange={changePage} />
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
