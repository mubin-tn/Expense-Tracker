"use client";

import { useState } from "react";
import Modal, { stopPropagation } from "./Modal";
import Spinner from "./Spinner";
import { CHOOSABLE_CATEGORIES, INCOME_CATEGORIES } from "../lib/utils";

const GROUPS: [string, string[]][] = [
  ["Spending", CHOOSABLE_CATEGORIES.filter((category) => !INCOME_CATEGORIES.includes(category))],
  ["Income", CHOOSABLE_CATEGORIES.filter((category) => INCOME_CATEGORIES.includes(category))],
];

/**
 * Tick the categories you use; the others are hidden from the pick lists.
 * Old transactions keep their category, and filters still show it.
 */
export default function CategoryChooser({ hidden, onSave, onClose }: {
  hidden: string[];
  onSave: (hidden: string[]) => Promise<void>;
  onClose: () => void;
}) {
  const [shown, setShown] = useState(() => new Set(CHOOSABLE_CATEGORIES.filter((category) => !hidden.includes(category))));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function toggle(category: string) {
    setShown((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }
  function setGroup(names: string[], on: boolean) {
    setShown((current) => {
      const next = new Set(current);
      for (const name of names) {
        if (on) next.add(name);
        else next.delete(name);
      }
      return next;
    });
  }

  async function save() {
    if (!shown.size) return setError("Keep at least one category.");
    setSaving(true);
    setError("");
    try {
      await onSave(CHOOSABLE_CATEGORIES.filter((category) => !shown.has(category)));
      onClose();
    } catch {
      setError("Could not save. Please try again.");
      setSaving(false);
    }
  }

  return (
    <Modal onClose={onClose}>
      <div className="transactionForm categoryChooser" onMouseDown={stopPropagation}>
        <div className="formHead">
          <div>
            <h2>Choose categories</h2>
            <p>Only ticked ones appear when you add a transaction or set budgets.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close">×</button>
        </div>

        {GROUPS.map(([title, names]) => {
          const on = names.filter((name) => shown.has(name)).length;
          return (
            <fieldset key={title} className="categoryGroup">
              <legend>
                {title} <span>{on} of {names.length}</span>
                <button type="button" onClick={() => setGroup(names, on < names.length)}>{on < names.length ? "Select all" : "Clear all"}</button>
              </legend>
              <div className="categoryGrid">
                {names.map((name) => (
                  <button key={name} type="button" role="checkbox" aria-checked={shown.has(name)} className={shown.has(name) ? "categoryPick on" : "categoryPick"} onClick={() => toggle(name)}>
                    <span className="adhkarTick" aria-hidden="true">{shown.has(name) ? "✓" : ""}</span>
                    {name}
                  </button>
                ))}
              </div>
            </fieldset>
          );
        })}

        <p className="categoryNote">Loan, transfer, MFS and Opening Balance categories are set by their type, so they aren&apos;t listed. Hiding a category doesn&apos;t change old transactions.</p>
        {error && <p className="formError">{error}</p>}
        <button type="button" className="primary submit" onClick={save} disabled={saving} aria-busy={saving}>{saving && <Spinner />}Save</button>
      </div>
    </Modal>
  );
}
