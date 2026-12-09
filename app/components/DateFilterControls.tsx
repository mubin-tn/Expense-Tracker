"use client";

import type { DateFilter } from "../lib/utils";
import { periodOptions } from "../lib/utils";

/**
 * Period dropdown (Current month … Current year, Custom dates) with From/To
 * date pickers when "Custom dates" is chosen. `extraOptions` go first in the list.
 */
export default function DateFilterControls<Extra extends string = never>({
  value,
  onChange,
  extraOptions = [],
  label = "Period",
}: {
  value: Omit<DateFilter, "period"> & { period: DateFilter["period"] | Extra };
  onChange: (next: Omit<DateFilter, "period"> & { period: DateFilter["period"] | Extra }) => void;
  extraOptions?: { value: Extra; label: string }[];
  label?: string;
}) {
  return (
    <>
      <label>
        {label}
        <select value={value.period} onChange={(e) => onChange({ ...value, period: e.target.value as DateFilter["period"] | Extra })}>
          {extraOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          {periodOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          <option value="custom">Custom dates</option>
        </select>
      </label>
      {value.period === "custom" && (
        <>
          <label>
            From
            <input type="date" value={value.from} max={value.to || undefined} onChange={(e) => onChange({ ...value, from: e.target.value })} />
          </label>
          <label>
            To
            <input type="date" value={value.to} min={value.from || undefined} onChange={(e) => onChange({ ...value, to: e.target.value })} />
          </label>
        </>
      )}
    </>
  );
}
