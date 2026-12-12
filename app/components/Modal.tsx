"use client";

import { ReactNode, useEffect, useRef } from "react";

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

let openModals = 0;

/**
 * The phone's Back button (and the browser's) closes the top popup instead of
 * leaving the page: each open popup adds a history entry; going back past it
 * closes it. Closing it any other way removes that entry again.
 */
export function useCloseOnBack(onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    const depth = ++openModals;
    let pushed = false;
    // Deferred, so React's double mount in development doesn't push twice.
    const timer = window.setTimeout(() => {
      // Keep Next.js's own state in the entry so its router treats Back as same-page.
      window.history.pushState({ ...window.history.state, modalDepth: depth }, "");
      pushed = true;
    }, 0);
    const onPopState = (event: PopStateEvent) => {
      const current = (event.state as { modalDepth?: number } | null)?.modalDepth ?? 0;
      if (pushed && current < depth) {
        pushed = false;
        close.current();
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", onPopState);
      openModals -= 1;
      if (pushed && (window.history.state as { modalDepth?: number } | null)?.modalDepth === depth) window.history.back();
    };
  }, []);
}

/** For popups that don't use <Modal>: render while open. */
export function CloseOnBack({ onClose }: { onClose: () => void }) {
  useCloseOnBack(onClose);
  return null;
}

export default function Modal({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useBodyScrollLock();
  useKeepFocusedFieldVisible();
  useCloseOnBack(onClose);
  return (
    <div className="modalBackdrop" onMouseDown={onClose}>
      {children}
    </div>
  );
}

export const stopPropagation = (event: { stopPropagation: () => void }) => event.stopPropagation();
