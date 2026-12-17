"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useData } from "./DataProvider";
import Modal, { stopPropagation } from "./Modal";
import Spinner from "./Spinner";
import CategoryChooser from "./CategoryChooser";
import { EXPENSE_TYPES, money, SPENDING_CATEGORIES } from "../lib/utils";

type Budgets = Record<string, number>;

/** This month's spending per category against the monthly limits you set. */
export default function BudgetPanel() {
  const { expenses } = useData();
  const [budgets, setBudgets] = useState<Budgets>({});
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    fetch("/api/budgets")
      .then((response) => (response.ok ? response.json() : {}))
      .then((data: Budgets) => data && typeof data === "object" && setBudgets(data))
      .catch(() => {});
  }, []);

  const today = new Date();
  const monthLabel = today.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  const spent = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const item of expenses) {
      const date = new Date(item.createdAt);
      if (date.getFullYear() !== today.getFullYear() || date.getMonth() !== today.getMonth() || date > today) continue;
      if (!EXPENSE_TYPES.includes(item.type)) continue;
      totals[item.category] = (totals[item.category] ?? 0) + (item.moneyOut || item.amount);
    }
    return totals;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expenses]);

  const rows = Object.entries(budgets)
    .map(([category, limit]) => ({ category, limit, spent: spent[category] ?? 0 }))
    .map((row) => ({ ...row, share: row.limit ? row.spent / row.limit : 0 }))
    .sort((a, b) => b.share - a.share);
  const total = rows.reduce((sum, row) => ({ limit: sum.limit + row.limit, spent: sum.spent + row.spent }), { limit: 0, spent: 0 });
  // Day of the month as a share of the month, to show whether spending is ahead of pace.
  const monthPace = today.getDate() / new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();

  return (
    <section className="panel bsTablePanel budgetPanel">
      <div className="budgetHead">
        <h2>Budgets <span>({monthLabel})</span></h2>
        <button type="button" className="secondaryButton" onClick={() => setEditing(true)}>{rows.length ? "Edit budgets" : "Set budgets"}</button>
      </div>
      {rows.length ? (
        <>
          <div className="budgetTotal">
            <span>Total <strong>{money(total.spent)}</strong> of {money(total.limit)}</span>
            <span className={total.spent > total.limit ? "moneyOut" : "moneyIn"}>
              {total.spent > total.limit ? `${money(total.spent - total.limit)} over` : `${money(total.limit - total.spent)} left`}
            </span>
          </div>
          <div className="budgetList">
            {rows.map((row) => {
              const tone = row.share > 1 ? "over" : row.share >= 0.8 ? "near" : "ok";
              return (
                <div className={`budgetRow ${tone}`} key={row.category}>
                  <div className="budgetTop">
                    <span>{row.category}</span>
                    <strong>{money(row.spent)} <small>/ {money(row.limit)}</small></strong>
                  </div>
                  <div className="budgetBar" style={{ ["--pace" as string]: `${monthPace * 100}%` }}>
                    <b style={{ width: `${Math.min(100, row.share * 100)}%` }} />
                  </div>
                  <small>
                    {row.share > 1 ? `${money(row.spent - row.limit)} over budget` : `${money(row.limit - row.spent)} left`}
                    {" · "}{Math.round(row.share * 100)}% used
                  </small>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <p className="bsEmpty">No budgets yet. Set a monthly limit for the categories you want to watch.</p>
      )}
      {editing && <BudgetEditor budgets={budgets} spent={spent} onClose={() => setEditing(false)} onSaved={(next) => { setBudgets(next); setEditing(false); }} />}
    </section>
  );
}

function BudgetEditor({ budgets, spent, onClose, onSaved }: {
  budgets: Budgets; spent: Record<string, number>; onClose: () => void; onSaved: (budgets: Budgets) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(
    () => Object.fromEntries(SPENDING_CATEGORIES.map((category) => [category, budgets[category] ? String(budgets[category]) : ""]))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { hiddenCategories, setHiddenCategories } = useData();
  const [choosing, setChoosing] = useState(false);
  // Hidden categories are left out, unless one already has a budget.
  const shown = SPENDING_CATEGORIES.filter((category) => !hiddenCategories.includes(category) || budgets[category]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = Object.fromEntries(Object.entries(values).filter(([, value]) => Number(value) > 0).map(([category, value]) => [category, Number(value)]));
      const response = await fetch("/api/budgets", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error();
      onSaved(await response.json());
    } catch {
      setError("Could not save budgets. Please try again.");
      setSaving(false);
    }
  }

  return (
    <Modal onClose={onClose}>
      <form className="transactionForm budgetForm" onSubmit={save} onMouseDown={stopPropagation}>
        <div className="formHead">
          <h2>Monthly budgets</h2>
          <button type="button" onClick={onClose}>×</button>
        </div>
        <p className="manageHint">
          Leave a category empty for no budget. Spent so far this month is shown under each.{" "}
          <button type="button" className="labelLink" onClick={() => setChoosing(true)}>Choose categories…</button>
        </p>
        <div className="budgetInputs">
          {shown.map((category) => (
            <label key={category}>
              <span>{category}<small>{spent[category] ? `spent ${money(spent[category])}` : ""}</small></span>
              <input
                type="number"
                min="0"
                step="1"
                inputMode="decimal"
                value={values[category]}
                onChange={(e) => setValues((current) => ({ ...current, [category]: e.target.value }))}
                placeholder="No budget"
              />
            </label>
          ))}
        </div>
        {error && <p className="formError" role="alert">{error}</p>}
        <button className="primary submit" type="submit" disabled={saving} aria-busy={saving}>
          {saving && <Spinner />}
          {saving ? "Saving…" : "Save budgets"}
        </button>
      </form>
      {choosing && <CategoryChooser hidden={hiddenCategories} onSave={setHiddenCategories} onClose={() => setChoosing(false)} />}
    </Modal>
  );
}
