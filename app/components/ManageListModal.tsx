"use client";

import { FormEvent, useState } from "react";
import Modal, { stopPropagation } from "./Modal";
import ConfirmDialog from "./ConfirmDialog";
import { DeleteIcon, StarIcon } from "./Icons";
import Spinner from "./Spinner";
import SuggestInput from "./SuggestInput";

type Props = {
  className: string;
  listClassName: string;
  title: string;
  inputLabel: string;
  placeholder: string;
  submitLabel: string;
  listTitle: string;
  emptyText: string;
  removeLabel: string;
  items: string[];
  onAdd: (name: string) => Promise<void>;
  /** Heading of the delete confirmation, e.g. "Delete this bank account?" */
  removeTitle: string;
  onRemove: (name: string) => Promise<void>;
  onClose: () => void;
  /** Small help text under the name field. */
  inputHint?: string;
  /** When given, the name is picked from this list instead of typed. */
  options?: string[];
  /** Optional "default" marker, e.g. the bank chosen first in the form. */
  defaultItem?: string;
  onSetDefault?: (name: string) => Promise<void>;
};

/** Shared "manage lenders/borrowers" and "manage banks" dialog. */
export default function ManageListModal(props: Props) {
  const [value, setValue] = useState("");
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Names not added yet, when picking from a fixed list.
  const choices = props.options?.filter((option) => !props.items.includes(option));

  async function submit(e: FormEvent) {
    e.preventDefault();
    let name = value.trim();
    if (!name || saving) return;
    if (choices) {
      // Only names from the list; accept any capitalisation and use the listed spelling.
      const listed = choices.find((choice) => choice.toLowerCase() === name.toLowerCase());
      if (!listed) {
        setError(props.items.some((item) => item.toLowerCase() === name.toLowerCase())
          ? `"${name}" is already added.`
          : `"${name}" is not on the list. Pick one of the suggestions.`);
        return;
      }
      name = listed;
    }
    setSaving(true);
    setError("");
    try {
      await props.onAdd(name);
      setValue("");
    } catch {
      setError("Could not add. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal onClose={props.onClose}>
      <form className={props.className} onSubmit={submit} onMouseDown={stopPropagation}>
        <div className="formHead">
          <h2>{props.title}</h2>
          <button type="button" onClick={props.onClose}>×</button>
        </div>
        <label>
          {props.inputLabel}
          {choices ? (
            <SuggestInput
              value={value}
              onChange={(text) => { setValue(text); setError(""); }}
              suggestions={choices}
              placeholder={choices.length ? props.placeholder : "Everything on the list is already added"}
              limit={8}
              required
            />
          ) : (
            <input value={value} onChange={(e) => setValue(e.target.value)} placeholder={props.placeholder} required />
          )}
        </label>
        {props.inputHint && <small className="manageHint">{props.inputHint}</small>}
        {error && <p className="formError" role="alert">{error}</p>}
        <button className="primary submit" type="submit" disabled={saving} aria-busy={saving}>
          {saving && <Spinner />}
          {saving ? "Adding…" : props.submitLabel}
        </button>
        <div className={props.listClassName}>
          <h3>{props.listTitle}</h3>
          {props.items.length ? (
            <ul>
              {props.items.map((item) => (
                <li key={item}>
                  <span className="manageItemName">{item}</span>
                  {props.onSetDefault && (
                    props.defaultItem === item ? (
                      <button type="button" className="defaultToggle isDefault" onClick={() => props.onSetDefault!("")} title="Default. Click to clear." aria-pressed="true"><StarIcon filled /> Default</button>
                    ) : (
                      <button type="button" className="defaultToggle" onClick={() => props.onSetDefault!(item)} title="Pick this first in the transaction form" aria-pressed="false"><StarIcon /> Set default</button>
                    )
                  )}
                  <button type="button" className="delete" onClick={() => setPendingRemove(item)} aria-label={`${props.removeLabel}: ${item}`} title="Delete">
                    <DeleteIcon />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>{props.emptyText}</p>
          )}
        </div>
        {/* Inside the form so its clicks don't reach (and close) the manage dialog. */}
        {pendingRemove && (
          <ConfirmDialog
            title={props.removeTitle}
            onConfirm={() => props.onRemove(pendingRemove)}
            onClose={() => setPendingRemove(null)}
          >
            <div className="confirmItem"><strong>{pendingRemove}</strong></div>
            <p>It will be removed from your list. Transactions that use it are kept.</p>
          </ConfirmDialog>
        )}
      </form>
    </Modal>
  );
}
