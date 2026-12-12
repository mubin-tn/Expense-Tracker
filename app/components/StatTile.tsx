import type { ReactNode } from "react";
import { money } from "../lib/utils";

export type Tone = "blue" | "teal" | "indigo" | "red" | "amber" | "pink" | "net";

/**
 * One figure in a summary row: coloured icon, label and value. A number is
 * shown as money; pass text for counts or percentages.
 */
export function StatTile({ tone, icon, label, value, highlight = false, negative = false }: {
  tone: Tone; icon: ReactNode; label: string; value: number | string; highlight?: boolean; negative?: boolean;
}) {
  return (
    <div className={`bsStat tone-${tone}${highlight ? " highlight" : ""}${negative ? " negative" : ""}`}>
      <span className="bsStatIcon" aria-hidden="true">{icon}</span>
      <div>
        <span className="bsStatLabel" title={label}>{label}</span>
        <strong className="bsStatValue">{typeof value === "number" ? money(value) : value}</strong>
      </div>
    </div>
  );
}

/** A white summary card with a title, a chip (e.g. the period) and its tiles. */
export function StatSummary({ title, chip, columns = 6, children }: { title: string; chip?: ReactNode; columns?: 4 | 5 | 6; children: ReactNode }) {
  return (
    <section className="bsSummary">
      <div className="bsSectionHead">
        <h2>{title}</h2>
        {chip && <span className="bsChip">{chip}</span>}
      </div>
      <div className={`bsStatGrid cols-${columns}`}>{children}</div>
    </section>
  );
}

const glyph = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
export const BankGlyph = () => <svg {...glyph}><path d="M3 10 12 4l9 6" /><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" /><path d="M3 20h18" /></svg>;
export const CashGlyph = () => <svg {...glyph}><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9.5v5M18 9.5v5" /></svg>;
export const CoinsGlyph = () => <svg {...glyph}><ellipse cx="9" cy="7" rx="5.5" ry="2.5" /><path d="M3.5 7v4c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5V7" /><path d="M9.5 16.3c.9.3 2 .5 3.2.5 3 0 5.5-1.1 5.5-2.5v-4" /><path d="M14.5 11.8c2.2.2 3.7.9 3.7 1.7" /></svg>;
export const ArrowGlyph = ({ down = false }: { down?: boolean }) => (
  <svg {...glyph}>{down ? <><path d="M17 7 7 17" /><path d="M16 17H7V8" /></> : <><path d="M7 17 17 7" /><path d="M8 7h9v9" /></>}</svg>
);
export const ChartGlyph = () => <svg {...glyph}><path d="M3 20h18" /><path d="m4 15 5-5 4 3 7-7" /><path d="M15 6h5v5" /></svg>;
export const ListGlyph = () => <svg {...glyph}><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></svg>;
export const CalendarGlyph = () => <svg {...glyph}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;
export const CheckGlyph = () => <svg {...glyph}><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></svg>;
export const CrossGlyph = () => <svg {...glyph}><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" /></svg>;
export const PeopleGlyph = () => <svg {...glyph}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.2 2.5 3.5 5.2" /></svg>;
export const BookGlyph = () => <svg {...glyph}><path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z" /><path d="M4 20a2 2 0 0 0 2 1h13v-3" /></svg>;
export const PhoneGlyph = () => <svg {...glyph}><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M10.5 18.5h3" /><path d="M9.5 8.5h5M9.5 12h3" /></svg>;
export const MosqueGlyph = () => <svg {...glyph}><path d="M12 3c-3 2-5 4-5 7h10c0-3-2-5-5-7z" /><path d="M5 21V10M19 21V10M5 21h14M9 21v-4a3 3 0 0 1 6 0v4" /></svg>;
