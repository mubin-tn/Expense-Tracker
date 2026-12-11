"use client";

import { FormEvent, useEffect, useState } from "react";
import type { Expense } from "../lib/types";
import { categories, getLocalDateString, LOAN_TYPES } from "../lib/utils";
import Modal, { stopPropagation } from "./Modal";
import SuggestInput from "./SuggestInput";
import Spinner from "./Spinner";

const BANK_TO_BANK = "Bank to Bank Transfer";
const BANK_ONLY_TYPES = ["Cash Withdraw", "Cash Deposit", BANK_TO_BANK];
// These types always use a category of the same name.
const FIXED_CATEGORY_TYPES = [...LOAN_TYPES, ...BANK_ONLY_TYPES];

const emptyForm = () => ({
  title: "",
  amount: "",
  type: "Expense",
  category: "Other Expense",
  account: "Cash",
  date: getLocalDateString(),
  notes: "",
  person: "",
  sourceBank: "",
  destinationBank: "",
});

const formFromExpense = (item: Expense) => ({
  title: item.title,
  amount: String(item.amount),
  type: item.type,
  category: item.category,
  account: item.account,
  date: getLocalDateString(new Date(item.createdAt)),
  notes: item.notes ?? "",
  person: item.person ?? "",
  sourceBank: item.sourceBank ?? "",
  destinationBank: item.destinationBank ?? "",
});

type Form = ReturnType<typeof emptyForm>;

/**
 * Sets the bank fields to suit the form's type and account. A bank already
 * chosen is kept while it still applies; otherwise `preferred` (the only bank,
 * or the default bank) is filled in.
 */
function fitBanks(form: Form, banks: string[], preferred: string): Form {
  const valid = (name: string) => (banks.includes(name) ? name : "");
  const pick = (name: string) => valid(name) || preferred;
  if (form.type === BANK_TO_BANK) {
    const source = pick(form.sourceBank);
    const others = banks.filter((bank) => bank !== source);
    const kept = valid(form.destinationBank);
    // With two banks there is only one place the money can go.
    const destination = kept && kept !== source ? kept : others.length === 1 ? others[0] : "";
    return { ...form, sourceBank: source, destinationBank: destination };
  }
  if (form.type === "Cash Withdraw") return { ...form, sourceBank: pick(form.sourceBank), destinationBank: "" };
  if (form.type === "Cash Deposit") return { ...form, sourceBank: "", destinationBank: pick(form.destinationBank) };
  if (form.account !== "Bank") return { ...form, sourceBank: "", destinationBank: "" };
  const bank = pick(form.destinationBank || form.sourceBank);
  return { ...form, sourceBank: bank, destinationBank: bank };
}

type Props = {
  editing: Expense | null;
  bankAccounts: string[];
  /** Bank picked first when the account is Bank ("" = none). */
  defaultBank: string;
  people: string[];
  /** Descriptions used before, most recent first. */
  descriptions: string[];
  /** Notes used before, most recent first. */
  notes: string[];
  onClose: () => void;
  onSaved: () => void;
};

export default function TransactionFormModal({ editing, bankAccounts, defaultBank, people, descriptions, notes, onClose, onSaved }: Props) {
  const [form, setForm] = useState(() => (editing ? formFromExpense(editing) : emptyForm()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // The only bank, else the default bank (if it still exists).
  const preferredBank = bankAccounts.length === 1 ? bankAccounts[0] : bankAccounts.includes(defaultBank) ? defaultBank : "";
  // Transfers need two banks; still offered when editing an existing transfer.
  const canTransfer = bankAccounts.length > 1 || editing?.type === BANK_TO_BANK;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      document.querySelector(".transactionForm")?.scrollTo({ top: 0 });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (form.account === "Bank" && bankAccounts.length > 0 && !form.destinationBank && !form.sourceBank) return;
    if (form.type === BANK_TO_BANK && form.sourceBank === form.destinationBank) {
      setError("Choose two different banks for a transfer.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(editing ? `/api/expenses/${editing.id}` : "/api/expenses", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!response.ok) throw new Error();
      onSaved();
    } catch {
      setError("Could not save. Please try again.");
      setSaving(false);
    }
  }

  function changeType(type: string) {
    setForm(fitBanks({
      ...form,
      type,
      account: BANK_ONLY_TYPES.includes(type) ? (bankAccounts.length > 0 ? "Bank" : "Cash") : form.account,
      category: FIXED_CATEGORY_TYPES.includes(type) ? type : form.category,
    }, bankAccounts, preferredBank));
  }

  function changeAccount(account: string) {
    setForm(fitBanks({ ...form, account }, bankAccounts, preferredBank));
  }

  const bankOptions = bankAccounts.map((bank) => <option key={bank}>{bank}</option>);

  return (
    <Modal onClose={onClose}>
      <form className="transactionForm" onSubmit={save} onMouseDown={stopPropagation}>
        <div className="formHead">
          <h2>{editing ? "Edit transaction" : "New transaction"}</h2>
          <button type="button" onClick={onClose}>×</button>
        </div>
        <label>
          Description
          <SuggestInput value={form.title} onChange={(title) => setForm((current) => ({ ...current, title }))} suggestions={descriptions} required />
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
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
        </div>
        <div className="formRow">
          <label>
            Type
            <select value={form.type} onChange={(e) => changeType(e.target.value)}>
              <option>Expense</option>
              <option>Income</option>
              {LOAN_TYPES.map((type) => <option key={type}>{type}</option>)}
              {bankAccounts.length > 0 && BANK_ONLY_TYPES
                .filter((type) => type !== BANK_TO_BANK || canTransfer)
                .map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          <label>
            Account
            <select value={form.account} onChange={(e) => changeAccount(e.target.value)}>
              <option>Cash</option>
              {bankAccounts.length > 0 && <option>Bank</option>}
            </select>
          </label>
        </div>
        <label>
          Category
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label>
          Notes
          <SuggestInput value={form.notes} onChange={(text) => setForm((current) => ({ ...current, notes: text }))} suggestions={notes} />
        </label>
        {LOAN_TYPES.includes(form.type) && (
          <label>
            Lender / Borrower
            <select value={form.person} onChange={(e) => setForm({ ...form, person: e.target.value })} required>
              <option value="">Select lender / borrower</option>
              {people.map((person) => <option key={person} value={person}>{person}</option>)}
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
              {bankOptions}
            </select>
          </label>
        )}
        {form.type === "Bank to Bank Transfer" && (
          <div className="formRow">
            <label>
              From bank
              <select value={form.sourceBank} onChange={(e) => setForm(fitBanks({ ...form, sourceBank: e.target.value }, bankAccounts, ""))} required>
                <option value="">Select source bank</option>
                {bankOptions}
              </select>
            </label>
            <label>
              To bank
              <select value={form.destinationBank} onChange={(e) => setForm({ ...form, destinationBank: e.target.value })} required>
                <option value="">Select destination bank</option>
                {bankAccounts.filter((bank) => bank !== form.sourceBank || bank === form.destinationBank).map((bank) => <option key={bank}>{bank}</option>)}
              </select>
            </label>
          </div>
        )}
        {form.account === "Bank" && !BANK_ONLY_TYPES.includes(form.type) && (
          <label>
            Bank name
            <select
              value={form.destinationBank || form.sourceBank}
              onChange={(e) => setForm({ ...form, sourceBank: e.target.value, destinationBank: e.target.value })}
              required
            >
              <option value="">Select bank</option>
              {bankOptions}
            </select>
          </label>
        )}
        {error && <p className="formError" role="alert">{error}</p>}
        <button className="primary submit" type="submit" disabled={saving} aria-busy={saving}>
          {saving && <Spinner />}
          {saving ? "Saving…" : editing ? "Update transaction" : "Save transaction"}
        </button>
      </form>
    </Modal>
  );
}
