"use client";

import { createContext, Dispatch, ReactNode, SetStateAction, useContext, useEffect, useMemo, useState } from "react";
import type { Expense } from "../lib/types";
import TransactionFormModal from "./TransactionFormModal";

type DataContextValue = {
  expenses: Expense[];
  bankAccounts: string[];
  /** Bank chosen first in the transaction form ("" = none). */
  defaultBank: string;
  setDefaultBank: (name: string) => Promise<void>;
  setBankAccounts: Dispatch<SetStateAction<string[]>>;
  loanPeople: string[];
  setLoanPeople: Dispatch<SetStateAction<string[]>>;
  addBank: (name: string) => Promise<void>;
  addPerson: (name: string) => Promise<void>;
  removeBank: (name: string) => Promise<void>;
  removePerson: (name: string) => Promise<void>;
  removeExpense: (id: number) => Promise<void>;
  openAdd: () => void;
  openEdit: (item: Expense) => void;
};

const DataContext = createContext<DataContextValue | null>(null);

export function useData() {
  const value = useContext(DataContext);
  if (!value) throw new Error("useData must be used inside <DataProvider>");
  return value;
}

async function fetchJson(url: string) {
  const response = await fetch(url);
  return response.json();
}

async function postName(url: string, name: string) {
  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
}

async function deleteName(url: string, name: string) {
  const response = await fetch(`${url}?name=${encodeURIComponent(name)}`, { method: "DELETE" });
  if (!response.ok) throw new Error("Delete failed");
}

const uniqueNames = (rows: { name: string }[]) => Array.from(new Set(rows.map((row) => row.name)));

/**
 * Holds data shared by every page (transactions, banks, lenders/borrowers)
 * plus the add/edit transaction dialog. Lives in the root layout, so it is
 * loaded once and survives navigation between pages.
 */
export default function DataProvider({ children }: { children: ReactNode }) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [bankAccounts, setBankAccounts] = useState<string[]>([]);
  const [defaultBank, setDefaultBankState] = useState("");
  const [loanPeople, setLoanPeople] = useState<string[]>([]);
  // undefined = dialog closed, null = adding, Expense = editing
  const [editing, setEditing] = useState<Expense | null | undefined>(undefined);

  async function loadExpenses() {
    try {
      const data = await fetchJson("/api/expenses");
      if (Array.isArray(data) && data.length) setExpenses(data);
    } catch {
      /* keep current data */
    }
  }

  useEffect(() => {
    loadExpenses();
    fetchJson("/api/loan-people")
      .then((data) => Array.isArray(data) && setLoanPeople(uniqueNames(data)))
      .catch(() => {});
    fetchJson("/api/bank-accounts")
      .then((data) => {
        if (!Array.isArray(data)) return;
        setBankAccounts(uniqueNames(data));
        setDefaultBankState(data.find((row: { isDefault?: boolean }) => row.isDefault)?.name ?? "");
      })
      .catch(() => {});
  }, []);

  // Lender/borrower choices also include names already used on transactions.
  const personOptions = useMemo(
    () => Array.from(new Set([
      ...loanPeople,
      ...expenses.map((item) => item.person).filter((person): person is string => Boolean(person)),
    ])),
    [loanPeople, expenses]
  );

  // Earlier descriptions and notes for the form's suggestions, most recent first.
  const { descriptions, notes } = useMemo(() => {
    const newest = [...expenses].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
    const unique = (values: (string | undefined)[]) =>
      Array.from(new Set(values.map((value) => value?.trim() ?? "").filter(Boolean)));
    return {
      descriptions: unique(newest.map((item) => item.title)),
      notes: unique(newest.map((item) => item.notes)),
    };
  }, [expenses]);

  const value: DataContextValue = {
    expenses,
    bankAccounts,
    defaultBank,
    async setDefaultBank(name) {
      const response = await fetch("/api/bank-accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) throw new Error("Could not set default bank");
      setDefaultBankState(name);
    },
    setBankAccounts,
    loanPeople,
    setLoanPeople,
    async addBank(name) {
      await postName("/api/bank-accounts", name);
      setBankAccounts((banks) => Array.from(new Set([...banks, name])));
    },
    async addPerson(name) {
      await postName("/api/loan-people", name);
      setLoanPeople((people) => Array.from(new Set([...people, name])));
    },
    async removeBank(name) {
      await deleteName("/api/bank-accounts", name);
      setBankAccounts((banks) => banks.filter((bank) => bank !== name));
      setDefaultBankState((current) => (current === name ? "" : current));
    },
    async removePerson(name) {
      await deleteName("/api/loan-people", name);
      setLoanPeople((people) => people.filter((person) => person !== name));
    },
    async removeExpense(id) {
      const response = await fetch(`/api/expenses/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Delete failed");
      setExpenses((items) => items.filter((item) => item.id !== id));
    },
    openAdd: () => setEditing(null),
    openEdit: (item) => setEditing(item),
  };

  return (
    <DataContext.Provider value={value}>
      {children}
      {editing !== undefined && (
        <TransactionFormModal
          key={editing?.id ?? "new"}
          editing={editing}
          bankAccounts={bankAccounts}
          defaultBank={defaultBank}
          people={personOptions}
          descriptions={descriptions}
          notes={notes}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            loadExpenses();
          }}
        />
      )}
    </DataContext.Provider>
  );
}
