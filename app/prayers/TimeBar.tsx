"use client";

import type { ReactNode } from "react";

/**
 * A progress fill behind some content (the prayer's name, times and time
 * left). The content is laid twice: dark over the empty part, white over the
 * fill (clipped to it), so it reads clearly on both sides of the edge.
 */
export default function TimeBar({ progress, label, tone = "prayer", className = "", children }: {
  progress: number;
  label: string;
  tone?: "prayer" | "restricted";
  className?: string;
  children: ReactNode;
}) {
  const percent = Math.round(progress * 1000) / 10;
  return (
    <div className={`timeBar ${tone} ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-label={label}>
      <div className="timeBarContent">{children}</div>
      <div className="timeBarFill" style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }} aria-hidden="true">
        <div className="timeBarContent">{children}</div>
      </div>
    </div>
  );
}
