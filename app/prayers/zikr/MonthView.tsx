"use client";

import { useMemo, useState } from "react";
import {
  adhkarComplete, heatLevel, monthDays, monthGrid, monthStats, shiftMonth, totalsByDay,
  type AdhkarDay, type Dhikr, type DhikrCount,
} from "../../lib/zikr";

const WEEKDAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
const number = (value: number) => value.toLocaleString("en-US");
const monthName = (month: string) => new Date(`${month}-01T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

/**
 * One month, shown either as a calendar shaded by how much was recited each
 * day (with morning and evening adhkar marks and a tap-a-day breakdown), or as
 * each zikr's total, rounds and days. Both share the month switcher and the
 * month's total against the same days of the month before.
 */
export default function MonthView({ mode, month, onMonth, today, earliest, dhikrs, counts, adhkar }: {
  mode: "calendar" | "zikr";
  /** "YYYY-MM"; kept by the page so switching between the two modes stays on it. */
  month: string;
  onMonth: (month: string) => void;
  today: string;
  /** The first day the page loaded counts for; months before it can't be shown. */
  earliest: string;
  dhikrs: Dhikr[];
  counts: DhikrCount[];
  adhkar: AdhkarDay[];
}) {
  const thisMonth = today.slice(0, 7);
  const [picked, setPicked] = useState<string | null>(null);

  const totals = useMemo(() => totalsByDay(counts), [counts]);
  const days = useMemo(() => monthDays(month), [month]);
  const grid = useMemo(() => monthGrid(month), [month]);
  const stats = useMemo(() => monthStats(totals, days, today), [totals, days, today]);
  const max = stats.best?.value ?? 0;

  // The same stretch of last month (1st up to the same date), when it was loaded.
  const previous = shiftMonth(month, -1);
  const comparable = `${previous}-01` >= earliest;
  const lastStats = useMemo(() => {
    const prevDays = monthDays(previous).slice(0, stats.elapsed || monthDays(previous).length);
    return monthStats(totals, prevDays, today);
  }, [totals, previous, stats.elapsed, today]);
  const change = comparable && lastStats.total > 0 ? Math.round(((stats.total - lastStats.total) / lastStats.total) * 100) : null;

  const adhkarByDay = useMemo(() => new Map(adhkar.map((row) => [row.date, row])), [adhkar]);
  const adhkarDays = (time: "morning" | "evening") => days.filter((day) => day <= today && adhkarComplete(adhkarByDay.get(day)?.[time])).length;

  // The day shown below the calendar: the one tapped, else today, else the month's best day.
  const selected = picked && picked.startsWith(month) ? picked : month === thisMonth ? today : stats.best?.day ?? null;
  const selectedRows = useMemo(() => {
    if (!selected) return [];
    return counts
      .filter((row) => row.date === selected && row.count > 0)
      .map((row) => ({ dhikr: dhikrs.find((item) => item.id === row.dhikrId), count: row.count }))
      .filter((row): row is { dhikr: Dhikr; count: number } => !!row.dhikr)
      .sort((a, b) => b.count - a.count);
  }, [counts, dhikrs, selected]);

  // Each zikr this month: total, rounds and on how many days.
  const perDhikr = useMemo(() => {
    const inMonth = counts.filter((row) => row.date.startsWith(month) && row.count > 0);
    return dhikrs
      .map((item) => {
        const rows = inMonth.filter((row) => row.dhikrId === item.id);
        return { ...item, total: rows.reduce((sum, row) => sum + row.count, 0), days: rows.length };
      })
      .filter((item) => item.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [counts, dhikrs, month]);
  const topTotal = Math.max(1, ...perDhikr.map((item) => item.total));

  // Only whole months that were loaded.
  const canBack = `${previous}-01` >= earliest;
  const isCurrent = month === thisMonth;

  const go = (to: string) => { onMonth(to); setPicked(null); };
  const selectedAdhkar = selected ? adhkarByDay.get(selected) : undefined;

  return (
    <div className="zikrMonth">
      {/* Month, its total and how it compares — one line */}
      <div className="zikrMonthNav">
        <button type="button" onClick={() => go(previous)} disabled={!canBack} aria-label="Previous month">‹</button>
        <div className="zikrMonthTitle">
          <strong>{monthName(month)}</strong>
          <span>
            {number(stats.total)} recited
            {change !== null && (
              <em className={change >= 0 ? "up" : "down"} title={`Same days of ${monthName(previous)}: ${number(lastStats.total)}`}>
                {change >= 0 ? "▲" : "▼"} {Math.abs(change)}%
              </em>
            )}
          </span>
        </div>
        <button type="button" onClick={() => go(shiftMonth(month, 1))} disabled={isCurrent} aria-label="Next month">›</button>
      </div>
      {!isCurrent && <button type="button" className="zikrMonthToday" onClick={() => go(thisMonth)}>Back to this month</button>}

      {mode === "calendar" && <>
      <div className="zikrCal" role="grid" aria-label={`Zikr in ${monthName(month)}`}>
        <div className="zikrCalRow zikrCalHead" role="row">
          {WEEKDAYS.map((name) => <span key={name} role="columnheader" className={name === "Fri" ? "isFri" : undefined}>{name}</span>)}
        </div>
        {grid.map((week, row) => (
          <div key={row} className="zikrCalRow" role="row">
            {week.map((day, column) => {
              if (!day) return <span key={column} className="zikrCalCell isBlank" aria-hidden="true" />;
              const value = totals.get(day) ?? 0;
              const future = day > today;
              const morning = adhkarComplete(adhkarByDay.get(day)?.morning);
              const evening = adhkarComplete(adhkarByDay.get(day)?.evening);
              const classes = [
                "zikrCalCell", `heat${heatLevel(value, max)}`,
                day === today && "isToday", day === selected && "isPicked", future && "isFuture", day === stats.best?.day && "isBest",
              ].filter(Boolean).join(" ");
              return (
                <button
                  key={day}
                  type="button"
                  role="gridcell"
                  className={classes}
                  disabled={future}
                  aria-selected={day === selected}
                  aria-label={`${dayName(day)}: ${number(value)}${day === stats.best?.day ? ", best day this month" : ""}${morning ? ", morning adhkar done" : ""}${evening ? ", evening adhkar done" : ""}`}
                  onClick={() => setPicked(day)}
                >
                  {Number(day.slice(8))}
                  {day === stats.best?.day && <em className="zikrBestStar" aria-hidden="true">★</em>}
                  {(morning || evening) && (
                    <i aria-hidden="true">
                      {morning && <span className="am" />}
                      {evening && <span className="pm" />}
                    </i>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="zikrCalLegend">
        <span className="zikrCalKey"><span className="am" /> Morning adhkar <b>{adhkarDays("morning")}/{stats.elapsed}</b></span>
        <span className="zikrCalKey"><span className="pm" /> Evening adhkar <b>{adhkarDays("evening")}/{stats.elapsed}</b></span>
        {stats.best && <span className="zikrCalKey"><em className="zikrBestStar" aria-hidden="true">★</em> Best day</span>}
      </div>

      {selected && (
        <div className="zikrDayCard">
          <div className="zikrDayCardHead">
            <strong>{selected === today ? "Today" : dayName(selected)}{selected === stats.best?.day && <em className="zikrBestStar" title="Best day this month"> ★</em>}</strong>
            <span className={adhkarComplete(selectedAdhkar?.morning) ? "zikrDayTag done" : "zikrDayTag"} title="Morning adhkar">☀ {adhkarComplete(selectedAdhkar?.morning) ? "✓" : "–"}</span>
            <span className={adhkarComplete(selectedAdhkar?.evening) ? "zikrDayTag done" : "zikrDayTag"} title="Evening adhkar">☾ {adhkarComplete(selectedAdhkar?.evening) ? "✓" : "–"}</span>
            <b>{number(totals.get(selected) ?? 0)}</b>
          </div>
          {selectedRows.length ? (
            <ul>
              {selectedRows.map(({ dhikr, count }) => (
                <li key={dhikr.id}>
                  <span>{dhikr.name}</span>
                  <strong>{number(count)}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="zikrEmpty">Nothing counted on this day.</p>
          )}
        </div>
      )}

      </>}

      {mode === "zikr" && (
        <ul className="zikrEach">
          {perDhikr.map((item) => {
            const rounds = Math.floor(item.total / item.target);
            return (
              <li key={item.id}>
                <div className="zikrEachTop">
                  <span className="zikrEachName">{item.name}{item.archived && <em> (removed)</em>}</span>
                  <strong>{number(item.total)}</strong>
                </div>
                <span className="zikrTotalBar"><span style={{ width: `${(item.total / topTotal) * 100}%` }} /></span>
                <div className="zikrEachMeta">
                  <span><b>{number(rounds)}</b> {rounds === 1 ? "round" : "rounds"} of {item.target}</span>
                  <span><b>{item.days}</b> of {stats.elapsed} days</span>
                  <span><b>{stats.total ? Math.round((item.total / stats.total) * 100) : 0}%</b> of the month</span>
                </div>
              </li>
            );
          })}
          {!perDhikr.length && <li className="zikrEmpty">Nothing counted in {monthName(month)}.</li>}
        </ul>
      )}
    </div>
  );
}
