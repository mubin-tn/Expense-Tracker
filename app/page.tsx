"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type Expense = {
  id: number;
  title: string;
  amount: number;
  type: string;
  category: string;
  account: string;
  moneyIn: number;
  moneyOut: number;
  notes: string;
  person?: string;
  sourceBank?: string;
  destinationBank?: string;
  createdAt: string;
};

const demoExpenses: Expense[] = [];

const categories = [
  "Salary",
  "Business Income",
  "Gift Received",
  "Other Income",
  "Food & Groceries",
  "Rent / Housing",
  "Utilities (Electric, Water, Internet)",
  "Transport / Fuel",
  "Phone",
  "Health",
  "Education",
  "Clothing",
  "Shopping",
  "Entertainment",
  "Family & Gifts",
  "Bank Fees",
  "Loan Interest",
  "Loan Taken",
  "Loan Repayment",
  "Loan Given",
  "Loan Returned",
  "Cash Withdraw",
  "Cash Deposit",
  "Bank to Bank Transfer",
  "Other Expense",
];
const money = (value: number) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const loanPeople: string[] = [];

export default function Home() {
  const [expenses, setExpenses] = useState<Expense[]>(demoExpenses);
  const [loanPeopleList, setLoanPeopleList] = useState<string[]>(loanPeople);
  const [showPeopleForm, setShowPeopleForm] = useState(false);
  const [newPerson, setNewPerson] = useState("");
  const [bankAccounts, setBankAccounts] = useState<string[]>([]);
  const [showBankForm, setShowBankForm] = useState(false);
  const [newBank, setNewBank] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [form, setForm] = useState({
    title: "",
    amount: "",
    type: "Expense",
    category: "Other Expense",
    account: "Cash",
    date: "2026-12-03",
    notes: "",
    person: "",
    sourceBank: "",
    destinationBank: "",
  });
  const [activeTab, setActiveTab] = useState<"all" | "loans" | "banks" | "transactions">("all");
  const [selectedBank, setSelectedBank] = useState("All Banks");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  async function load() {
    try {
      const response = await fetch("/api/expenses");
      const data = await response.json();
      if (Array.isArray(data) && data.length) setExpenses(data);
    } catch {
      /* keep demo data */
    }
  }

  async function loadPeople() {
    try {
      const response = await fetch("/api/loan-people");
      const data = await response.json();
      if (Array.isArray(data)) {
        setLoanPeopleList(Array.from(new Set([
          ...loanPeople,
          ...data.map((person: { name: string }) => person.name),
        ])));
      }
    } catch {
      /* keep starter people */
    }
  }

  async function loadBanks() {
    try {
      const response = await fetch("/api/bank-accounts");
      const data = await response.json();
      if (Array.isArray(data)) {
        setBankAccounts(Array.from(new Set(data.map((bank: { name: string }) => bank.name))));
      }
    } catch {
      /* keep default bank */
    }
  }

  useEffect(() => {
    load();
    loadPeople();
    loadBanks();

    const params = new URLSearchParams(window.location.search);
    const page = Number(params.get("page"));
    const size = Number(params.get("pageSize"));
    setCurrentPage(Number.isFinite(page) && page > 0 ? page : 1);
    setPageSize([10, 25, 50, 100].includes(size) ? size : 10);

    const onPopState = () => {
      const nextParams = new URLSearchParams(window.location.search);
      const nextPage = Number(nextParams.get("page"));
      const nextSize = Number(nextParams.get("pageSize"));
      setCurrentPage(Number.isFinite(nextPage) && nextPage > 0 ? nextPage : 1);
      setPageSize([10, 25, 50, 100].includes(nextSize) ? nextSize : 10);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (form.account === "Bank" && bankAccounts.length > 0 && !form.destinationBank && !form.sourceBank) return;
    const method = editingId === null ? "POST" : "PATCH";
    const url = editingId === null ? "/api/expenses" : `/api/expenses/${editingId}`;
    await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setForm({
      title: "",
      amount: "",
      type: "Expense",
      category: "Other Expense",
      account: "Cash",
      date: "2026-12-03",
      notes: "",
      person: "",
      sourceBank: "",
      destinationBank: "",
    });
    setEditingId(null);
    setShowForm(false);
    load();
  }

  async function remove(id: number) {
    await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    setExpenses((items) => items.filter((item) => item.id !== id));
  }

  const yearExpenses = useMemo(
    () => expenses.filter((item) => new Date(item.createdAt).getFullYear() === selectedYear),
    [expenses, selectedYear]
  );
  const income = yearExpenses.reduce(
    (sum, item) => sum + (item.moneyIn || (["Income", "Loan Taken", "Loan Returned"].includes(item.type) ? item.amount : 0)),
    0
  );
  const expense = yearExpenses.reduce(
    (sum, item) => sum + (item.moneyOut || (["Expense", "Loan Repayment", "Loan Given"].includes(item.type) ? item.amount : 0)),
    0
  );
  const loansStillOwed = expenses.reduce((sum, item) => {
    if (item.type === "Loan Taken") return sum + item.amount;
    if (item.type === "Loan Repayment") return sum - item.amount;
    return sum;
  }, 0);
  const loansOwedToMe = expenses.reduce((sum, item) => {
    if (item.type === "Loan Given") return sum + item.amount;
    if (item.type === "Loan Returned") return sum - item.amount;
    return sum;
  }, 0);

  const bank = yearExpenses.reduce((sum, item) => {
    if (item.type === "Cash Withdraw") return sum - item.amount;
    if (item.type === "Cash Deposit") return sum + item.amount;
    if (item.type === "Loan Taken" || item.type === "Income") return item.account === "Bank" ? sum + item.amount : sum;
    if (item.type === "Loan Repayment" || item.type === "Loan Given" || item.type === "Expense") return item.account === "Bank" ? sum - item.amount : sum;
    if (item.type === "Loan Returned") return item.account === "Bank" ? sum + item.amount : sum;
    return sum;
  }, 0);

  const cash = yearExpenses.reduce((sum, item) => {
    if (item.type === "Cash Withdraw") return sum + item.amount;
    if (item.type === "Cash Deposit") return sum - item.amount;
    if (item.type === "Loan Taken" || item.type === "Income" || item.type === "Loan Returned") return item.account !== "Bank" ? sum + item.amount : sum;
    if (item.type === "Loan Repayment" || item.type === "Loan Given" || item.type === "Expense") return item.account !== "Bank" ? sum - item.amount : sum;
    return sum;
  }, 0);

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

  const loanSummary = useMemo(() => {
    const people = new Map<string, { name: string; taken: number; repaid: number; given: number; returned: number }>();
    for (const item of expenses) {
      if (!["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned"].includes(item.type)) continue;
      const name = (item.person || item.title || "Unknown").trim();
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
  }, [expenses]);

  const categoryTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    yearExpenses
      .filter((item) => ["Expense", "Loan Repayment", "Loan Given"].includes(item.type))
      .forEach((item) => {
        totals[item.category] = (totals[item.category] ?? 0) + (item.moneyOut || item.amount);
      });
    return Object.entries(totals).sort((a, b) => b[1] - a[1]);
  }, [yearExpenses]);

  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const monthData = months.map((name, index) => {
    const rows = yearExpenses.filter((item) => new Date(item.createdAt).getMonth() === index);
    return {
      name,
      income: rows.reduce((sum, item) => sum + (item.moneyIn || (["Income", "Loan Taken", "Loan Returned"].includes(item.type) ? item.amount : 0)), 0),
      expense: rows.reduce((sum, item) => sum + (item.moneyOut || (["Expense", "Loan Repayment", "Loan Given"].includes(item.type) ? item.amount : 0)), 0),
    };
  });

  function openEdit(item: Expense) {
    const date = new Date(item.createdAt);
    const localDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    setEditingId(item.id);
    setForm({
      title: item.title,
      amount: String(item.amount),
      type: item.type,
      category: item.category,
      account: item.account,
      date: localDate,
      notes: item.notes ?? "",
      person: item.person ?? "",
      sourceBank: item.sourceBank ?? "",
      destinationBank: item.destinationBank ?? "",
    });
    setShowForm(true);
  }

  function openAdd() {
    setEditingId(null);
    setForm({
      title: "",
      amount: "",
      type: "Expense",
      category: "Other Expense",
      account: "Cash",
      date: "2026-12-03",
      notes: "",
      person: "",
      sourceBank: "",
      destinationBank: "",
    });
    setShowForm(true);
  }

  function openPeopleForm() {
    setShowPeopleForm(true);
  }

  function closePeopleForm() {
    setShowPeopleForm(false);
  }

  async function createPerson(e: FormEvent) {
    e.preventDefault();
    const name = newPerson.trim();
    if (!name) return;
    await fetch("/api/loan-people", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setLoanPeopleList((people) => Array.from(new Set([...people, name])));
    setForm((current) => ({ ...current, person: name }));
    setNewPerson("");
    setShowPeopleForm(false);
  }

  function openBankForm() {
    setShowBankForm(true);
  }

  function closeBankForm() {
    setShowBankForm(false);
  }

  async function createBank(e: FormEvent) {
    e.preventDefault();
    const name = newBank.trim();
    if (!name) return;
    await fetch("/api/bank-accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setBankAccounts((banks) => Array.from(new Set([...banks, name])));
    setNewBank("");
  }

  useEffect(() => {
    load();
    loadPeople();
    loadBanks();
  }, []);

  const sortedTransactions = useMemo(
    () => [...yearExpenses].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [yearExpenses]
  );
  const totalPages = Math.max(1, Math.ceil(sortedTransactions.length / pageSize));
  const pagedTransactions = sortedTransactions.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function updatePagination(page: number, size = pageSize) {
    const safePage = Math.max(1, Math.min(page, Math.max(1, Math.ceil(sortedTransactions.length / size))));
    setCurrentPage(safePage);
    setPageSize(size);

    const params = new URLSearchParams(window.location.search);
    params.set("page", String(safePage));
    params.set("pageSize", String(size));
    window.history.pushState({}, "", `${window.location.pathname}?${params.toString()}`);
  }

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  useEffect(() => {
    if (!showForm && !showPeopleForm && !showBankForm) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [showForm, showPeopleForm, showBankForm]);

  useEffect(() => {
    if (showForm) {
      const frame = window.requestAnimationFrame(() => {
        document.querySelector(".transactionForm")?.scrollTo({ top: 0 });
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [showForm]);

  useEffect(() => {
    if (form.account !== "Bank" || bankAccounts.length !== 1) return;

    const onlyBank = bankAccounts[0];
    if (form.sourceBank === onlyBank && form.destinationBank === onlyBank) return;

    setForm((current) => ({
      ...current,
      sourceBank: onlyBank,
      destinationBank: onlyBank,
    }));
  }, [form.account, bankAccounts]);

  return (
    <main className="dashboard">
      <header className="topbar">
        <div>
          <span className="brandMark">ET</span>
          <div>
            <strong>**Expense Tracker**</strong>
            <small>Personal finance dashboard</small>
          </div>
        </div>
        <div className="topbarActions">
          <button className="primary" onClick={openAdd}>+ Add transaction</button>
        </div>
      </header>

      <nav className="pageTabs" aria-label="Dashboard pages">
        <div className="tabList">
          <button type="button" className={activeTab === "all" ? "tab active" : "tab"} onClick={() => setActiveTab("all")}>Balance Summary</button>
          <button type="button" className={activeTab === "loans" ? "tab active" : "tab"} onClick={() => setActiveTab("loans")}>Loan Summary</button>
          <button type="button" className={activeTab === "banks" ? "tab active" : "tab"} onClick={() => setActiveTab("banks")}>Banks Summary</button>
          <button type="button" className={activeTab === "transactions" ? "tab active" : "tab"} onClick={() => setActiveTab("transactions")}>Transactions</button>
        </div>
      </nav>

      <section className="summaryCard">
        <div className="summaryTitle">
          Summary <span>All time</span>
        </div>
        <div className="summaryGrid">
          <div>
            <span>Bank balance</span>
            <strong>{money(0 + bank)}</strong>
          </div>
          <div>
            <span>Cash in hand</span>
            <strong>{money(0 + cash)}</strong>
          </div>
          <div>
            <span>Total money</span>
            <strong>{money(0 + bank + cash)}</strong>
          </div>
          <div>
            <span>Loans still owed</span>
            <strong>{money(loansStillOwed)}</strong>
          </div>
          <div>
            <span>Loans owed to me</span>
            <strong>{money(loansOwedToMe)}</strong>
          </div>
          <div className="net">
            <span>Net worth</span>
            <strong>{money(0 + bank + cash - loansStillOwed + loansOwedToMe)}</strong>
          </div>
        </div>
      </section>

      {activeTab === "loans" && (
        <section className="panel loansSummaryPanel">
          <div className="sectionHeader loanHeader">
            <div>
              <h2>Loans Summary</h2>
              <p>Borrowed and lent amounts grouped by lender or borrower.</p>
            </div>
            <div className="summaryHeaderActions">
              <button className="secondaryButton" type="button" onClick={openPeopleForm}>Manage lenders / borrowers</button>
            </div>
          </div>
          <div className="loanSummaryCards">
            <div><span>Total borrowed</span><strong>{money(expenses.filter((item) => item.type === "Loan Taken").reduce((sum, item) => sum + item.amount, 0))}</strong></div>
            <div><span>Loan repayments</span><strong>{money(expenses.filter((item) => item.type === "Loan Repayment").reduce((sum, item) => sum + item.amount, 0))}</strong></div>
            <div><span>Total lent</span><strong>{money(expenses.filter((item) => item.type === "Loan Given").reduce((sum, item) => sum + item.amount, 0))}</strong></div>
            <div><span>Amounts returned</span><strong>{money(expenses.filter((item) => item.type === "Loan Returned").reduce((sum, item) => sum + item.amount, 0))}</strong></div>
          </div>
          <div className="tableWrap">
            <table>
              <thead><tr><th>Person</th><th>Loan Taken</th><th>Repaid</th><th>I Owe</th><th>Loan Given</th><th>Returned to Me</th><th>Owed to Me</th><th>Status</th></tr></thead>
              <tbody>
                {loanSummary.map((row) => (
                  <tr key={row.name}>
                    <td><strong>{row.name}</strong></td>
                    <td>{money(row.taken)}</td>
                    <td>{money(row.repaid)}</td>
                    <td className="moneyOut">{row.owedByMe > 0 ? money(row.owedByMe) : "-"}</td>
                    <td>{money(row.given)}</td>
                    <td>{money(row.returned)}</td>
                    <td className="moneyIn">{row.owedToMe > 0 ? money(row.owedToMe) : "-"}</td>
                    <td>{row.owedByMe > 0 && row.owedToMe > 0 ? "Both" : row.owedByMe > 0 ? "I owe" : row.owedToMe > 0 ? "Owes me" : "Settled"}</td>
                  </tr>
                ))}
                {!loanSummary.length && <tr><td colSpan={8} className="emptyLoanSummary">No loan transactions yet</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === "all" && (
        <>
          <section className="controls">
            <label>
              Year to show
              <input
                type="number"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
              />
            </label>
          </section>

          <section className="middleGrid">
            <div className="panel monthlyPanel">
              <h2>Month by month</h2>
              <div className="tableWrap">
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Income</th>
                      <th>Expenses</th>
                      <th>Saved / Expense</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthData.map((month) => (
                      <tr key={month.name}>
                        <td>
                          {month.name} {selectedYear}
                        </td>
                        <td>{month.income ? money(month.income) : "-"}</td>
                        <td>{month.expense ? money(month.expense) : "-"}</td>
                        <td>
                          {month.income || month.expense ? money(month.income - month.expense) : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="panel categoryPanel">
              <h2>
                Spending by category <span>(selected year)</span>
              </h2>
              <div className="categoryList">
                {categoryTotals.length ? (
                  categoryTotals.map(([name, value]) => (
                    <div key={name}>
                      <span>{name}</span>
                      <strong>{money(value)}</strong>
                    </div>
                  ))
                ) : (
                  <p>No spending for this year</p>
                )}
              </div>
            </div>
          </section>

          <section className="chartCard panel">
            <h2>Income vs Expenses</h2>
            <div className="barChart">
              {monthData.map((month) => (
                <div className="barMonth" key={month.name}>
                  <div className="bars">
                    <i
                      className="incomeBar"
                      style={{ height: `${Math.max(3, (month.income / 80000) * 100)}%` }}
                    />
                    <i
                      className="expenseBar"
                      style={{ height: `${Math.max(3, (month.expense / 80000) * 100)}%` }}
                    />
                  </div>
                  <span>{month.name.slice(0, 3)}</span>
                </div>
              ))}
            </div>
            <div className="legend">
              <i />Income <i />Expenses
            </div>
          </section>
        </>
      )}

      {activeTab === "transactions" && (
        <section className="panel transactionsPanel">
          <div className="sectionHeader">
            <div>
              <h2>Transactions</h2>
              <p>One row per money movement. Fill yellow columns only. Use Data.</p>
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
                {pagedTransactions.map((item) => (
                  <tr key={item.id}>
                    <td>{new Date(item.createdAt).toLocaleDateString("en-GB")}</td>
                    <td>{item.title}</td>
                    <td>{item.type}</td>
                    <td>{item.category}</td>
                    <td>{item.account}</td>
                    <td className="moneyIn">{item.moneyIn ? money(item.moneyIn) : ""}</td>
                    <td className="moneyOut">{item.moneyOut ? money(item.moneyOut) : ""}</td>
                    <td>{item.notes}</td>
                    <td>
                      <div className="rowActions">
                        <button
                          className="edit"
                          onClick={() => openEdit(item)}
                          aria-label="Edit transaction"
                        >
                          Edit
                        </button>
                        <button
                          className="delete"
                          onClick={() => remove(item.id)}
                          aria-label="Delete transaction"
                        >
                          ×
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pagination">
            <label>
              Rows per page
              <select value={pageSize} onChange={(e) => updatePagination(1, Number(e.target.value))}>
                {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <span>{sortedTransactions.length ? (currentPage - 1) * pageSize + 1 : 0}-{Math.min(currentPage * pageSize, sortedTransactions.length)} of {sortedTransactions.length}</span>
            <button
              className="prevPage"
              onClick={() => updatePagination(currentPage - 1)}
              disabled={currentPage === 1}
            >
              ◀️ Previous
            </button>
            <button
              className="nextPage"
              onClick={() => updatePagination(currentPage + 1)}
              disabled={currentPage === totalPages}
            >
              Next ▶️
            </button>
          </div>
        </section>
      )}

      {showForm && (
        <div
          className="modalBackdrop"
          onMouseDown={() => setShowForm(false)}
        >
          <form
            className="transactionForm"
            onSubmit={save}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="formHead">
              <h2>{editingId !== null ? "Edit transaction" : "New transaction"}</h2>
              <button type="button" onClick={() => setShowForm(false)}>
                ×
              </button>
            </div>
            <label>
              Description
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </label>
            <div className="formRow">
              <label>
                Amount
                <input
                  type="number"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  required
                />
              </label>
              <label>
                Date
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </label>
            </div>
            <div className="formRow">
              <label>
                Type
                <select
                  value={form.type}
                  onChange={(e) => {
                    const type = e.target.value;
                    setForm({
                      ...form,
                      type,
                      account: type === "Cash Withdraw" || type === "Cash Deposit" || type === "Bank to Bank Transfer" ? (bankAccounts.length > 0 ? "Bank" : "Cash") : form.account,
                      sourceBank: (type === "Cash Withdraw" || type === "Bank to Bank Transfer") && bankAccounts.length === 1 ? bankAccounts[0] : "",
                      destinationBank: (type === "Cash Deposit" || type === "Bank to Bank Transfer") && bankAccounts.length === 1 ? bankAccounts[0] : "",
                      category:
                        type === "Loan Taken"
                          ? "Loan Taken"
                          : type === "Loan Repayment"
                            ? "Loan Repayment"
                            : type === "Loan Given"
                              ? "Loan Given"
                              : type === "Loan Returned"
                                ? "Loan Returned"
                                : type === "Cash Withdraw"
                                  ? "Cash Withdraw"
                                  : type === "Cash Deposit"
                                    ? "Cash Deposit"
                                    : type === "Bank to Bank Transfer"
                                      ? "Bank to Bank Transfer"
                                      : form.category,
                    });
                  }}
                >
                  <option>Expense</option>
                  <option>Income</option>
                  <option>Loan Taken</option>
                  <option>Loan Repayment</option>
                  <option>Loan Given</option>
                  <option>Loan Returned</option>
                  {bankAccounts.length > 0 && <option>Cash Withdraw</option>}
                  {bankAccounts.length > 0 && <option>Cash Deposit</option>}
                  {bankAccounts.length > 0 && <option>Bank to Bank Transfer</option>}
                </select>
              </label>
              <label>
                Account
                <select
                  value={form.account}
                  onChange={(e) => {
                    const account = e.target.value;
                    setForm({
                      ...form,
                      account,
                      sourceBank: account === "Bank" && bankAccounts.length === 1 ? bankAccounts[0] : "",
                      destinationBank: account === "Bank" && bankAccounts.length === 1 ? bankAccounts[0] : "",
                    });
                  }}
                >
                  <option>Cash</option>
                  {bankAccounts.length > 0 && <option>Bank</option>}
                </select>
              </label>
            </div>
            <label>
              Category
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>
            <label>
              Notes
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </label>
            {["Loan Taken", "Loan Repayment", "Loan Given", "Loan Returned"].includes(form.type) && (
              <label>
                Lender / Borrower
                <select
                  value={form.person}
                  onChange={(e) => setForm({ ...form, person: e.target.value })}
                  required
                >
                  <option value="">Select lender / borrower</option>
                  {Array.from(new Set([
                    ...loanPeopleList,
                    ...expenses.map((item) => item.person).filter((person): person is string => Boolean(person)),
                  ])).map((person) => (
                    <option key={person} value={person}>{person}</option>
                  ))}
                </select>
              </label>
            )}
            {(form.type === "Cash Deposit" || form.type === "Cash Withdraw") && (
              <label>
                {form.type === "Cash Deposit" ? "Deposit to bank" : "Withdraw from bank"}
                <select
                  value={form.type === "Cash Deposit" ? form.destinationBank : form.sourceBank}
                  onChange={(e) => setForm(form.type === "Cash Deposit" ? { ...form, destinationBank: e.target.value } : { ...form, sourceBank: e.target.value })}
                  required
                >
                  <option value="">Select bank</option>
                  {bankAccounts.map((bank) => <option key={bank}>{bank}</option>)}
                </select>
              </label>
            )}
            {form.type === "Bank to Bank Transfer" && (
              <div className="formRow">
                <label>
                  From bank
                  <select value={form.sourceBank} onChange={(e) => setForm({ ...form, sourceBank: e.target.value })} required>
                    <option value="">Select source bank</option>
                    {bankAccounts.map((bank) => <option key={bank}>{bank}</option>)}
                  </select>
                </label>
                <label>
                  To bank
                  <select value={form.destinationBank} onChange={(e) => setForm({ ...form, destinationBank: e.target.value })} required>
                    <option value="">Select destination bank</option>
                    {bankAccounts.map((bank) => <option key={bank}>{bank}</option>)}
                  </select>
                </label>
              </div>
            )}
            {form.account === "Bank" && !["Cash Deposit", "Cash Withdraw", "Bank to Bank Transfer"].includes(form.type) && (
              <label>
                Bank name
                <select
                  value={form.destinationBank || form.sourceBank}
                  onChange={(e) => setForm({ ...form, sourceBank: e.target.value, destinationBank: e.target.value })}
                  required
                >
                  <option value="">Select bank</option>
                  {bankAccounts.map((bank) => <option key={bank}>{bank}</option>)}
                </select>
              </label>
            )}
            <button className="primary submit" type="submit">
              {editingId !== null ? "Update transaction" : "Save transaction"}
            </button>
          </form>
        </div>
      )}

      {showPeopleForm && (
        <div
          className="modalBackdrop"
          onMouseDown={closePeopleForm}
        >
          <form
            className="peopleForm"
            onSubmit={createPerson}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="formHead">
              <h2>Manage Lenders / Borrowers</h2>
              <button type="button" onClick={closePeopleForm}>
                ×
              </button>
            </div>
            <label>
              Add new person
              <input
                value={newPerson}
                onChange={(e) => setNewPerson(e.target.value)}
                placeholder="Enter a name"
                required
              />
            </label>
            <button className="primary submit" type="submit">
              Add person
            </button>
            <div className="existingPeople">
              <h3>Existing people</h3>
              {loanPeopleList.length ? (
                <ul>
                  {loanPeopleList.map((person) => (
                    <li key={person}>
                      {person}
                      <button
                        className="delete"
                        onClick={() => setLoanPeopleList((prev) => prev.filter((p) => p !== person))}
                        aria-label="Remove person"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No people added yet</p>
              )}
            </div>
          </form>
        </div>
      )}

      {showBankForm && (
        <div
          className="modalBackdrop"
          onMouseDown={closeBankForm}
        >
          <form
            className="peopleForm bankForm"
            onSubmit={createBank}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="formHead">
              <h2>Manage Bank Accounts</h2>
              <button type="button" onClick={closeBankForm}>
                ×
              </button>
            </div>
            <label>
              Add new bank account
              <input
                value={newBank}
                onChange={(e) => setNewBank(e.target.value)}
                placeholder="Enter a bank name"
                required
              />
            </label>
            <button className="primary submit" type="submit">
              Add bank
            </button>
            <div className="existingPeople existingBanks">
              <h3>Existing bank accounts</h3>
              {bankAccounts.length ? (
                <ul>
                  {bankAccounts.map((account) => (
                    <li key={account}>
                      {account}
                      <button
                        className="delete"
                        onClick={() => setBankAccounts((prev) => prev.filter((a) => a !== account))}
                        aria-label="Remove bank account"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No bank accounts added yet</p>
              )}
            </div>
          </form>
        </div>
      )}

      {activeTab === "banks" && (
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
              <button className="secondaryButton" type="button" onClick={openBankForm}>Manage banks</button>
            </div>
          </div>
          <div className="tableWrap">
            <table>
              <thead><tr><th>Bank</th><th>Money In</th><th>Money Out</th><th>Net Movement</th></tr></thead>
              <tbody>
                {bankSummary.map((row) => (
                  <tr key={row.name}><td><strong>{row.name}</strong></td><td className="moneyIn">{money(row.moneyIn)}</td><td className="moneyOut">{money(row.moneyOut)}</td><td>{money(row.net)}</td></tr>
                ))}
                {!bankSummary.length && <tr><td colSpan={4} className="emptyLoanSummary">No bank accounts yet</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
