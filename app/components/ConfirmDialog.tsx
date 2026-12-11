"use client";

import { ReactNode, useEffect, useState } from "react";
import Modal, { stopPropagation } from "./Modal";
import Spinner from "./Spinner";

type Props = {
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
};

/**
 * "Are you sure?" dialog for destructive actions. Cancel is focused first, so
 * pressing Enter by accident does not delete anything; Escape closes it.
 */
export default function ConfirmDialog({ title, children, confirmLabel = "Delete", onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      onClose();
    } catch {
      setError("Could not delete. Please try again.");
      setBusy(false);
    }
  }

  return (
    <Modal onClose={() => !busy && onClose()}>
      <div className="confirmDialog" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle" onMouseDown={stopPropagation}>
        <h2 id="confirmTitle">{title}</h2>
        <div className="confirmBody">{children}</div>
        {error && <p className="confirmError">{error}</p>}
        <div className="confirmActions">
          <button type="button" className="secondaryButton" onClick={onClose} disabled={busy} autoFocus>Cancel</button>
          <button type="button" className="dangerButton" onClick={confirm} disabled={busy} aria-busy={busy}>
            {busy && <Spinner />}
            {busy ? "Deleting…" : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
