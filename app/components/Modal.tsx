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

export default function Modal({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useBodyScrollLock();
  return (
    <div className="modalBackdrop" onMouseDown={onClose}>
      {children}
    </div>
  );
}

export const stopPropagation = (event: { stopPropagation: () => void }) => event.stopPropagation();
