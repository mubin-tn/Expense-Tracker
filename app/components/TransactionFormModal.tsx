"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { Expense } from "../lib/types";
import { categories, getLocalDateString, LOAN_TYPES, money, startingCategory } from "../lib/utils";
import CategoryChooser from "./CategoryChooser";
import { type AccountKind, accountForType, kindOfAccount, MFS_FEE, MOBILE_BANKING, OPENING_BALANCE, TRANSFERS } from "../lib/accounts";
import Modal, { stopPropagation } from "./Modal";
import SuggestInput from "./SuggestInput";
import Spinner from "./Spinner";
import { evaluateAmount, isExpression } from "../lib/calc";

const BANK_TYPES = ["Cash Withdraw", "Cash Deposit", "Bank to Bank Transfer"];
const MOBILE_TYPES = ["Cash to MFS", "MFS to Cash", "Bank to MFS", "MFS to Bank", "MFS to MFS", MFS_FEE];
// These types always use a category of the same name.
const FIXED_CATEGORY_TYPES = [...LOAN_TYPES, ...BANK_TYPES, ...MOBILE_TYPES, OPENING_BALANCE];
/** Types whose Account follows from the type itself. */
const isLockedAccount = (type: string) => Boolean(TRANSFERS[type]) || type === MFS_FEE;
const CALC_KEYS = [["+", "Add"], ["−", "Subtract"], ["×", "Multiply"], ["÷", "Divide"]] as const;
const kindLabel: Record<Exclude<AccountKind, "cash">, string> = { bank: "bank", mfs: "MFS wallet" };

type Named = Exclude<AccountKind, "cash">;
type Lists = Record<Named, string[]>;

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
/** Starting values for a new transaction, e.g. from "Record repayment". */
export type TransactionPrefill = Partial<Pick<Form, "title" | "amount" | "type" | "person" | "notes">>;

/**
 * Sets the bank / wallet fields to suit the form's type and account. A choice
 * already made is kept while it still applies; otherwise `preferred` (the only
 * one, or the default) is filled in. Transfers keep the sending side in
 * sourceBank and the receiving side in destinationBank.
 */
function fitAccounts(form: Form, lists: Lists, preferred: Record<Named, string>): Form {
  const valid = (kind: Named, name: string) => (lists[kind].includes(name) ? name : "");
  const pick = (kind: Named, name: string) => valid(kind, name) || preferred[kind];
  const transfer = TRANSFERS[form.type];
  if (transfer) {
    const source = transfer.from === "cash" ? "" : pick(transfer.from, form.sourceBank);
    let destination = "";
    if (transfer.to !== "cash" && transfer.to === transfer.from) {
      // Same kind on both sides: never the same account; with two there is only one choice.
      const others = lists[transfer.to].filter((name) => name !== source);
      const kept = valid(transfer.to, form.destinationBank);
      destination = kept && kept !== source ? kept : others.length === 1 ? others[0] : "";
    } else if (transfer.to !== "cash") {
      destination = pick(transfer.to, form.destinationBank);
    }
    return { ...form, sourceBank: source, destinationBank: destination };
  }
  const kind = form.type === MFS_FEE ? "mfs" : kindOfAccount(form.account);
  if (kind === "cash") return { ...form, sourceBank: "", destinationBank: "" };
  const name = pick(kind, form.destinationBank || form.sourceBank);
  return { ...form, sourceBank: name, destinationBank: name };
}

type Props = {
  editing: Expense | null;
  prefill?: TransactionPrefill;
  bankAccounts: string[];
  /** Bank picked first when the account is Bank ("" = none). */
  defaultBank: string;
  /** Mobile banking wallets, e.g. bKash, Nagad. */
  mfsAccounts: string[];
  defaultMfs: string;
  people: string[];
  /** Descriptions used before, most recent first. */
  descriptions: string[];
  /** Notes used before, most recent first. */
  notes: string[];
  /** Categories the user hid; still shown when a transaction already uses one. */
  hiddenCategories: string[];
  onChooseCategories: (hidden: string[]) => Promise<void>;
  onClose: () => void;
  onSaved: () => void;
};

export default function TransactionFormModal({ editing, prefill, bankAccounts, defaultBank, mfsAccounts, defaultMfs, people, descriptions, notes, hiddenCategories, onChooseCategories, onClose, onSaved }: Props) {
  const [form, setForm] = useState(() => {
    if (editing) return formFromExpense(editing);
    const start = { ...emptyForm(), category: startingCategory(hiddenCategories), ...prefill };
    // A prefilled fixed type (loans, transfers…) also fixes its category.
    return prefill?.type && FIXED_CATEGORY_TYPES.includes(prefill.type) ? { ...start, category: prefill.type } : start;
  });
  const [saving, setSaving] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState("");
  const lists: Lists = { bank: bankAccounts, mfs: mfsAccounts };
  // The only one, else the default (if it still exists).
  const preferredOf = (items: string[], fallback: string) => (items.length === 1 ? items[0] : items.includes(fallback) ? fallback : "");
  const preferred = { bank: preferredOf(bankAccounts, defaultBank), mfs: preferredOf(mfsAccounts, defaultMfs) };
  const transfer = TRANSFERS[form.type];
  const accountKind = form.type === MFS_FEE ? "mfs" : kindOfAccount(form.account);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      document.querySelector(".transactionForm")?.scrollTo({ top: 0 });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  /** A type is offered when you have the accounts it needs (or you are editing one). */
  function available(type: string) {
    if (editing?.type === type) return true;
    const count = { cash: Infinity, bank: bankAccounts.length, mfs: mfsAccounts.length };
    if (type === MFS_FEE) return count.mfs > 0;
    const sides = TRANSFERS[type];
    if (!sides) return true;
    if (sides.from === sides.to) return count[sides.from] > 1;
    return count[sides.from] > 0 && count[sides.to] > 0;
  }

  // Amount can be a sum: 1200+350, 3*450, (500+250)/2.
  const amountRef = useRef<HTMLInputElement>(null);
  const sum = isExpression(form.amount) ? evaluateAmount(form.amount) : undefined;

  /** Swap a finished sum for its result (left alone if it can't be worked out). */
  function finishSum() {
    if (sum !== undefined && sum !== null && sum >= 0) setForm((current) => ({ ...current, amount: String(sum) }));
  }

  /** Put an operator at the cursor; phone number pads have no + × ÷ keys. */
  function insertOperator(operator: string) {
    const input = amountRef.current;
    const start = input?.selectionStart ?? form.amount.length;
    const end = input?.selectionEnd ?? form.amount.length;
    const next = form.amount.slice(0, start) + operator + form.amount.slice(end);
    setForm((current) => ({ ...current, amount: next }));
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + 1, start + 1);
    });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (transfer && transfer.from === transfer.to && form.sourceBank === form.destinationBank) {
      setError(`Choose two different ${transfer.from === "mfs" ? "wallets" : "banks"} for a transfer.`);
      return;
    }
    const amount = evaluateAmount(form.amount);
    if (amount === null || amount < 0) {
      setError("Amount must be a number or a sum like 1200+350 that comes to zero or more.");
      return;
    }
    setForm((current) => ({ ...current, amount: String(amount) }));
    setSaving(true);
    setError("");
    try {
      const response = await fetch(editing ? `/api/expenses/${editing.id}` : "/api/expenses", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, amount: String(amount) }),
      });
      if (!response.ok) throw new Error();
      onSaved();
    } catch {
      setError("Could not save. Please try again.");
      setSaving(false);
    }
  }

  function changeType(type: string) {
    // Leaving a transfer, start again from Cash rather than the transfer's account.
    const baseAccount = isLockedAccount(form.type) ? "Cash" : form.account;
    setForm(fitAccounts({
      ...form,
      type,
      account: accountForType(type, baseAccount),
      category: FIXED_CATEGORY_TYPES.includes(type) ? type : FIXED_CATEGORY_TYPES.includes(form.category) ? startingCategory(hiddenCategories) : form.category,
    }, lists, preferred));
  }

  function changeAccount(account: string) {
    setForm(fitAccounts({ ...form, account }, lists, preferred));
  }

  const optionsFor = (kind: Named, without = "") =>
    lists[kind].filter((name) => name !== without).map((name) => <option key={name}>{name}</option>);

  const typeGroups = [
    { label: "Everyday", types: ["Expense", "Income"] },
    { label: "Loans", types: LOAN_TYPES },
    { label: "Bank", types: BANK_TYPES },
    { label: "Mobile banking", types: MOBILE_TYPES },
    { label: "Setup", types: [OPENING_BALANCE] },
  ].map((group) => ({ ...group, types: group.types.filter(available) })).filter((group) => group.types.length);

  // Account choices: Cash always, Bank / Mobile Banking when you have one (or it is already set).
  const accountOptions = ["Cash", "Bank", MOBILE_BANKING].filter((account) =>
    account === "Cash" || account === form.account || (account === "Bank" ? bankAccounts.length > 0 : mfsAccounts.length > 0)
  );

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
              ref={amountRef}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="e.g. 1200+350"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              onBlur={finishSum}
              required
            />
            <span className="calcBar">
              {CALC_KEYS.map(([key, label]) => (
                <button key={key} type="button" className="calcKey" onMouseDown={(e) => e.preventDefault()} onClick={() => insertOperator(key)} aria-label={label}>{key}</button>
              ))}
              {sum !== undefined && <output className={sum === null ? "calcResult invalid" : "calcResult"}>{sum === null ? "Can't work this out" : `= ${money(sum)}`}</output>}
            </span>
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
              {typeGroups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.types.map((type) => <option key={type}>{type}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label>
            Account
            <select
              value={form.account}
              onChange={(e) => changeAccount(e.target.value)}
              disabled={isLockedAccount(form.type)}
              title={isLockedAccount(form.type) ? "Set by the transaction type" : undefined}
            >
              {accountOptions.map((account) => <option key={account}>{account}</option>)}
            </select>
          </label>
        </div>
        {!FIXED_CATEGORY_TYPES.includes(form.type) && (
          <label>
            <span className="labelRow">
              Category
              <button type="button" className="labelLink" onClick={() => setChoosing(true)}>Choose categories…</button>
            </span>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {categories.filter((category) => (!FIXED_CATEGORY_TYPES.includes(category) && !hiddenCategories.includes(category)) || category === form.category)
                .map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
        )}
        <label>
          Notes
          <SuggestInput value={form.notes} onChange={(text) => setForm((current) => ({ ...current, notes: text }))} suggestions={notes} />
        </label>
        {LOAN_TYPES.includes(form.type) && (
          <label>
            Lender / Borrower
            <select value={form.person} onChange={(e) => setForm({ ...form, person: e.target.value })} required>
              <option value="">Select lender / borrower</option>
              {(form.person && !people.includes(form.person) ? [form.person, ...people] : people).map((person) => <option key={person} value={person}>{person}</option>)}
            </select>
          </label>
        )}
        {transfer && (transfer.from !== "cash" || transfer.to !== "cash") && (
          <div className={transfer.from !== "cash" && transfer.to !== "cash" ? (transfer.from === transfer.to ? "transferRow" : "formRow") : undefined}>
            {transfer.from !== "cash" && (
              <label>
                From {kindLabel[transfer.from]}
                <select
                  value={form.sourceBank}
                  onChange={(e) => setForm(fitAccounts({ ...form, sourceBank: e.target.value }, lists, { bank: "", mfs: "" }))}
                  required
                >
                  <option value="">Select {kindLabel[transfer.from]}</option>
                  {optionsFor(transfer.from)}
                </select>
              </label>
            )}
            {transfer.from !== "cash" && transfer.from === transfer.to && (
              <button
                type="button"
                className="swapButton"
                onClick={() => setForm({ ...form, sourceBank: form.destinationBank, destinationBank: form.sourceBank })}
                disabled={!form.sourceBank && !form.destinationBank}
                aria-label="Swap from and to"
                title="Swap from and to"
              >
                ⇄
              </button>
            )}
            {transfer.to !== "cash" && (
              <label>
                To {kindLabel[transfer.to]}
                <select value={form.destinationBank} onChange={(e) => setForm({ ...form, destinationBank: e.target.value })} required>
                  <option value="">Select {kindLabel[transfer.to]}</option>
                  {optionsFor(transfer.to, transfer.from === transfer.to ? form.sourceBank : "")}
                </select>
              </label>
            )}
          </div>
        )}
        {!transfer && accountKind !== "cash" && (
          <label>
            {accountKind === "mfs" ? "MFS wallet" : "Bank name"}
            <select
              value={form.destinationBank || form.sourceBank}
              onChange={(e) => setForm({ ...form, sourceBank: e.target.value, destinationBank: e.target.value })}
              required
            >
              <option value="">Select {kindLabel[accountKind]}</option>
              {optionsFor(accountKind)}
            </select>
          </label>
        )}
        {error && <p className="formError" role="alert">{error}</p>}
        <button className="primary submit" type="submit" disabled={saving} aria-busy={saving}>
          {saving && <Spinner />}
          {saving ? "Saving…" : editing ? "Update transaction" : "Save transaction"}
        </button>
      </form>
      {choosing && (
        <CategoryChooser
          hidden={hiddenCategories}
          onSave={async (hidden) => {
            await onChooseCategories(hidden);
            // If the picked category was just hidden, move to one still shown.
            setForm((current) => hidden.includes(current.category) && !FIXED_CATEGORY_TYPES.includes(current.category) && !editing
              ? { ...current, category: startingCategory(hidden) }
              : current);
          }}
          onClose={() => setChoosing(false)}
        />
      )}
    </Modal>
  );
}
