"use client";

import { ReactNode, useEffect } from "react";

/** Locks page scroll while any modal is mounted. */
export function useBodyScrollLock() {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);
}

/**
 * When the phone keyboard opens, the screen shrinks; scroll the field being
 * typed in back into view so it isn't hidden behind the keyboard.
 */
export function useKeepFocusedFieldVisible() {
  useEffect(() => {
    const reveal = () => {
      const field = document.activeElement;
      if (field instanceof HTMLElement && field.matches("input, textarea, select")) {
        field.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    };
    // Wait for the resize to settle before scrolling.
    let timer = 0;
    const onResize = () => { window.clearTimeout(timer); timer = window.setTimeout(reveal, 120); };
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
    };
  }, []);
}

export default function Modal({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useBodyScrollLock();
  useKeepFocusedFieldVisible();
  return (
    <div className="modalBackdrop" onMouseDown={onClose}>
      {children}
    </div>
  );
}

export const stopPropagation = (event: { stopPropagation: () => void }) => event.stopPropagation();
