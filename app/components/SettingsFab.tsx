"use client";

import { type CSSProperties, type PointerEvent, ReactNode, useEffect, useRef, useState } from "react";
import { GearIcon } from "./Icons";
import { CloseOnBack } from "./Modal";

const SIZE = 54;
const MARGIN = 8;
const STORAGE_KEY = "settingsFabPosition";

type Position = { x: number; y: number };

/** Keeps the button fully on screen. */
const clamp = ({ x, y }: Position): Position => ({
  x: Math.min(Math.max(x, MARGIN), window.innerWidth - SIZE - MARGIN),
  y: Math.min(Math.max(y, MARGIN), window.innerHeight - SIZE - MARGIN),
});

/**
 * One floating ⚙ button that opens settings / filters in a popup.
 * Drag it anywhere; the spot is remembered on this device (shared by all pages).
 * A tap (no drag) opens the popup, which opens next to the button.
 * Closes on the backdrop, the ✕ button or Escape. `active` puts a dot on the
 * button, e.g. when filters are applied.
 */
export default function SettingsFab({ title, active = false, children }: { title: string; active?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<Position | null>(null);
  const drag = useRef<{ startX: number; startY: number; origin: Position; moved: boolean } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Restore the saved spot, and keep it on screen when the window size changes.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved && typeof saved.x === "number" && typeof saved.y === "number") setPosition(clamp(saved));
    } catch { /* ignore a bad saved value */ }
    const onResize = () => setPosition((current) => (current ? clamp(current) : current));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    drag.current = { startX: event.clientX, startY: event.clientY, origin: { x: rect.left, y: rect.top }, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) < 6) return; // still a tap
    state.moved = true;
    setPosition(clamp({ x: state.origin.x + dx, y: state.origin.y + dy }));
  }

  function onPointerUp() {
    const state = drag.current;
    drag.current = null;
    if (!state) return;
    if (!state.moved) {
      setOpen((value) => !value);
      return;
    }
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) localStorage.setItem(STORAGE_KEY, JSON.stringify({ x: rect.left, y: rect.top }));
  }

  const buttonStyle: CSSProperties | undefined = position
    ? { left: position.x, top: position.y, right: "auto", bottom: "auto" }
    : undefined;

  // Open the popup beside the button: above it when the button is in the lower half,
  // below it otherwise; aligned to whichever side of the screen the button is on.
  let panelStyle: CSSProperties | undefined;
  if (position) {
    const onRight = position.x + SIZE / 2 > window.innerWidth / 2;
    const inLowerHalf = position.y + SIZE / 2 > window.innerHeight / 2;
    panelStyle = {
      left: onRight ? "auto" : position.x,
      right: onRight ? Math.max(window.innerWidth - position.x - SIZE, MARGIN) : "auto",
      top: inLowerHalf ? "auto" : position.y + SIZE + 10,
      bottom: inLowerHalf ? window.innerHeight - position.y + 10 : "auto",
      maxHeight: inLowerHalf ? position.y - 10 - MARGIN : window.innerHeight - position.y - SIZE - 10 - MARGIN,
    };
  }

  return (
    <>
      {open && <div className="quranSettingsBackdrop" onClick={() => setOpen(false)} />}
      {open && <CloseOnBack onClose={() => setOpen(false)} />}
      {open && (
        <div className="quranSettingsPanel" style={panelStyle} role="dialog" aria-label={title}>
          <div className="quranSettingsTitle">
            <strong>{title}</strong>
            <button type="button" onClick={() => setOpen(false)} aria-label={`Close ${title}`}>✕</button>
          </div>
          {children}
        </div>
      )}
      <button
        ref={buttonRef}
        type="button"
        className={`quranSettingsFab${open ? " open" : ""}${active && !open ? " hasDot" : ""}`}
        style={buttonStyle}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { drag.current = null; }}
        onKeyDown={(event) => {
          // Pointer handlers replace onClick, so keep Enter / Space working.
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setOpen((value) => !value);
          }
        }}
        aria-label={`${title} (drag to move)`}
        aria-expanded={open}
        title={`${title} — drag to move`}
      >
        {open ? "✕" : <GearIcon size={22} />}
      </button>
    </>
  );
}
