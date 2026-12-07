"use client";

import { FormEvent, useState } from "react";
import Modal, { stopPropagation } from "./Modal";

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
  onRemove: (name: string) => void;
  onClose: () => void;
};

/** Shared "manage lenders/borrowers" and "manage banks" dialog. */
export default function ManageListModal(props: Props) {
  const [value, setValue] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const name = value.trim();
    if (!name) return;
    await props.onAdd(name);
    setValue("");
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
          <input value={value} onChange={(e) => setValue(e.target.value)} placeholder={props.placeholder} required />
        </label>
        <button className="primary submit" type="submit">{props.submitLabel}</button>
        <div className={props.listClassName}>
          <h3>{props.listTitle}</h3>
          {props.items.length ? (
            <ul>
              {props.items.map((item) => (
                <li key={item}>
                  {item}
                  <button type="button" className="delete" onClick={() => props.onRemove(item)} aria-label={props.removeLabel}>
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>{props.emptyText}</p>
          )}
        </div>
      </form>
    </Modal>
  );
}
