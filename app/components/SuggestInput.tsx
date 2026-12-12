"use client";

import { useId, useMemo, useState } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** Earlier values, most recent first. */
  suggestions: string[];
  required?: boolean;
  limit?: number;
  placeholder?: string;
};

/**
 * A normal text input (type anything) that also offers matching earlier values.
 * Matches that start with the typed text come first, then ones containing it.
 * ↑/↓ to move, Enter or tap to pick, Esc to close.
 */
export default function SuggestInput({ value, onChange, suggestions, required, limit = 6, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();

  const matches = useMemo(() => {
    const text = value.trim().toLowerCase();
    if (!text) return suggestions.slice(0, limit);
    const starts: string[] = [];
    const contains: string[] = [];
    for (const item of suggestions) {
      const lower = item.toLowerCase();
      if (lower === text) continue;
      if (lower.startsWith(text)) starts.push(item);
      else if (lower.includes(text)) contains.push(item);
    }
    return [...starts, ...contains].slice(0, limit);
  }, [value, suggestions, limit]);

  const showList = open && matches.length > 0;

  function pick(item: string) {
    onChange(item);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!showList) {
      if (event.key === "ArrowDown") setOpen(true);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (index + 1) % matches.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index <= 0 ? matches.length - 1 : index - 1));
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault(); // pick instead of submitting the form
      pick(matches[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  }

  // Bold the typed part inside each suggestion.
  function highlight(item: string) {
    const text = value.trim();
    const at = text ? item.toLowerCase().indexOf(text.toLowerCase()) : -1;
    if (at < 0) return item;
    return (
      <>
        {item.slice(0, at)}
        <strong>{item.slice(at, at + text.length)}</strong>
        {item.slice(at + text.length)}
      </>
    );
  }

  return (
    <div className="suggestInput">
      <input
        value={value}
        required={required}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul className="suggestList" id={listId} role="listbox">
          {matches.map((item, index) => (
            <li
              key={item}
              role="option"
              aria-selected={index === active}
              className={index === active ? "active" : undefined}
              // mousedown (not click) so the input doesn't blur first and close the list
              onMouseDown={(e) => {
                e.preventDefault();
                pick(item);
              }}
              onMouseEnter={() => setActive(index)}
            >
              {highlight(item)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
