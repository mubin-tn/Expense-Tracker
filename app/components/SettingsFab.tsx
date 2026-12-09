"use client";

import { ReactNode, useEffect, useState } from "react";

/**
 * One floating ⚙ button that opens settings / filters in a popup.
 * Closes on the backdrop, the ✕ button or Escape. `active` puts a dot on the
 * button, e.g. when filters are applied.
 */
export default function SettingsFab({ title, active = false, children }: { title: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {open && <div className="quranSettingsBackdrop" onClick={() => setOpen(false)} />}
      {open && (
        <div className="quranSettingsPanel" role="dialog" aria-label={title}>
          <div className="quranSettingsTitle">
            <strong>{title}</strong>
            <button type="button" onClick={() => setOpen(false)} aria-label={`Close ${title}`}>✕</button>
          </div>
          {children}
        </div>
      )}
      <button
        type="button"
        className={`quranSettingsFab${open ? " open" : ""}${active && !open ? " hasDot" : ""}`}
        onClick={() => setOpen((value) => !value)}
        aria-label={title}
        aria-expanded={open}
        title={title}
      >
        {open ? "✕" : "⚙"}
      </button>
    </>
  );
}
