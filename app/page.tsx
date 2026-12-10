"use client";

import { type ReactNode, useMemo, useState } from "react";
import { useData } from "./components/DataProvider";
import type { Expense } from "./lib/types";
import type { DateFilter } from "./lib/utils";
import { dateFilterRange, EXPENSE_TYPES, filterByDate, getPeriodRange, INCOME_TYPES, money } from "./lib/utils";
import DateFilterControls from "./components/DateFilterControls";

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The pie chart follows the page's "View period" unless given its own dates. */
const FOLLOW_PAGE = "page";
type PieFilter = Omit<DateFilter, "period"> & { period: DateFilter["period"] | typeof FOLLOW_PAGE };

const pieColors = [
  "#4e79a7", "#f28e2b", "#e15759", "#76b7b2", "#59a14f",
  "#edc949", "#af7aa1", "#ff9da7", "#9c755f", "#bab0ac",
  "#6b77a4", "#b07aa1",
];

/** Expense totals per category, largest first. */
function totalsByCategory(rows: Expense[]) {
  const totals: Record<string, number> = {};
  rows
    .filter((item) => EXPENSE_TYPES.includes(item.type))
    .forEach((item) => {
      totals[item.category] = (totals[item.category] ?? 0) + (item.moneyOut || item.amount);
    });
  return Object.entries(totals).sort((a, b) => b[1] - a[1]);
}

export default function BalanceSummaryPage() {
  const { expenses } = useData();
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [viewFilter, setViewFilter] = useState<DateFilter>({ period: "currentMonth", from: "", to: "" });

  // "Current year" shows the year picked in "Year to show". Custom dates may leave either end open (null).
  const periodRange = useMemo(
    () => viewFilter.period === "currentYear" ? getPeriodRange("currentYear", selectedYear) : dateFilterRange(viewFilter),
    [viewFilter, selectedYear]
  );
  const periodExpenses = useMemo(() => expenses.filter((item) => {
    const date = new Date(item.createdAt);
    return (!periodRange.start || date >= periodRange.start) && (!periodRange.end || date <= periodRange.end);
  }), [expenses, periodRange]);

  const [pieFilter, setPieFilter] = useState<PieFilter>({ period: FOLLOW_PAGE, from: "", to: "" });
  const pieExpenses = useMemo(
    () => pieFilter.period === FOLLOW_PAGE ? periodExpenses : filterByDate(expenses, pieFilter as DateFilter),
    [expenses, periodExpenses, pieFilter]
  );
  const pieLabel = pieFilter.period === FOLLOW_PAGE
    ? periodRange.label
    : dateFilterRange(pieFilter as DateFilter).label;

  const loansStillOwed = expenses.reduce((sum, item) => {
    if (item.type === "Loan Taken") return sum + item.amount;
    if (item.type === "Loan Repayment") return sum - item.amount;
    return sum;
  }, 0);
  const loansOwedToMe = expenses.reduce((sum, item) => {
    if (item.type === "Loan Given") return sum + item.amount;
    if (item.type === "Loan Returned") return sum - item.amount;
    return sum;
  }, 0);

  const bank = periodExpenses.reduce((sum, item) => {
    if (item.type === "Cash Withdraw") return sum - item.amount;
    if (item.type === "Cash Deposit") return sum + item.amount;
    if (item.type === "Loan Taken" || item.type === "Income") return item.account === "Bank" ? sum + item.amount : sum;
    if (item.type === "Loan Repayment" || item.type === "Loan Given" || item.type === "Expense") return item.account === "Bank" ? sum - item.amount : sum;
    if (item.type === "Loan Returned") return item.account === "Bank" ? sum + item.amount : sum;
    return sum;
  }, 0);

  const cash = periodExpenses.reduce((sum, item) => {
    if (item.type === "Cash Withdraw") return sum + item.amount;
    if (item.type === "Cash Deposit") return sum - item.amount;
    if (item.type === "Loan Taken" || item.type === "Income" || item.type === "Loan Returned") return item.account !== "Bank" ? sum + item.amount : sum;
    if (item.type === "Loan Repayment" || item.type === "Loan Given" || item.type === "Expense") return item.account !== "Bank" ? sum - item.amount : sum;
    return sum;
  }, 0);

  const categoryTotals = useMemo(() => totalsByCategory(periodExpenses), [periodExpenses]);
  const pieCategoryTotals = useMemo(() => totalsByCategory(pieExpenses), [pieExpenses]);

  // Every month from the start of the period to its end. An open end of a custom
  // range is taken from the earliest / latest transaction in it.
  const monthData = useMemo(() => {
    const times = periodExpenses.map((item) => new Date(item.createdAt).getTime());
    const start = periodRange.start ?? (times.length ? new Date(Math.min(...times)) : new Date());
    const end = periodRange.end ?? (times.length ? new Date(Math.max(...times)) : new Date());

    const byMonth = new Map<string, Expense[]>();
    for (const item of periodExpenses) {
      const date = new Date(item.createdAt);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      byMonth.set(key, [...(byMonth.get(key) ?? []), item]);
    }

    const result = [];
    for (let cursor = new Date(start.getFullYear(), start.getMonth(), 1); cursor <= end; cursor.setMonth(cursor.getMonth() + 1)) {
      const year = cursor.getFullYear();
      const month = cursor.getMonth();
      const rows = byMonth.get(`${year}-${month}`) ?? [];
      result.push({
        key: `${year}-${month}`,
        name: months[month],
        year,
        income: rows.reduce((sum, item) => sum + (item.moneyIn || (INCOME_TYPES.includes(item.type) ? item.amount : 0)), 0),
        expense: rows.reduce((sum, item) => sum + (item.moneyOut || (EXPENSE_TYPES.includes(item.type) ? item.amount : 0)), 0),
      });
    }
    return result;
  }, [periodExpenses, periodRange]);
  const spansYears = monthData.length > 0 && monthData[0].year !== monthData[monthData.length - 1].year;

  const chartMaximum = useMemo(() => {
    const highestValue = monthData.reduce((highest, month) => Math.max(highest, month.income, month.expense), 0);
    if (highestValue <= 0) return 100;
    const roughStep = highestValue / 4;
    const magnitude = 10 ** Math.floor(Math.log10(roughStep));
    const normalized = roughStep / magnitude;
    const roundedStep = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * magnitude;
    return Math.max(roundedStep * 4, 100);
  }, [monthData]);

  const pieChart = useMemo(() => {
    const total = pieCategoryTotals.reduce((sum, [, value]) => sum + value, 0);
    if (!total) return { total: 0, gradient: "conic-gradient(#e5e9ef 0 100%)", rows: [] };

    let cumulative = 0;
    const rows = pieCategoryTotals.map(([name, value], index) => {
      const percentage = (value / total) * 100;
      const start = cumulative;
      cumulative += percentage;
      return { name, value, percentage, color: pieColors[index % pieColors.length], start, end: cumulative };
    });
    const gradient = `conic-gradient(${rows.map((row) =>
      `${row.color} ${row.start.toFixed(2)}% ${row.end.toFixed(2)}%`
    ).join(", ")})`;
    return { total, gradient, rows };
  }, [pieCategoryTotals]);

  const netWorth = bank + cash - loansStillOwed + loansOwedToMe;
  const periodTotals = monthData.reduce(
    (sum, month) => ({ income: sum.income + month.income, expense: sum.expense + month.expense, saved: sum.saved + month.income - month.expense }),
    { income: 0, expense: 0, saved: 0 }
  );
  const categorySpend = categoryTotals.reduce((sum, [, value]) => sum + value, 0);
  const today = new Date();
  const currentMonthKey = `${today.getFullYear()}-${today.getMonth()}`;

  const barHeight = (value: number) => `${Math.min(100, Math.max(3, (value / chartMaximum) * 100))}%`;

  return (
    <>
      <section className="bsSummary">
        <div className="bsSectionHead">
          <h2>Summary</h2>
          <span className="bsChip">All time</span>
        </div>
        <div className="bsStatGrid">
          <StatTile tone="blue" icon={<BankGlyph />} label="Bank balance" value={bank} />
          <StatTile tone="teal" icon={<CashGlyph />} label="Cash in hand" value={cash} />
          <StatTile tone="indigo" icon={<CoinsGlyph />} label="Total money" value={bank + cash} />
          <StatTile tone="red" icon={<ArrowGlyph down />} label="Loans still owed" value={loansStillOwed} />
          <StatTile tone="amber" icon={<ArrowGlyph />} label="Loans owed to me" value={loansOwedToMe} />
          <StatTile tone="net" icon={<ChartGlyph />} label="Net worth" value={netWorth} highlight negative={netWorth < 0} />
        </div>
      </section>

      <section className="controls bsToolbar">
        <DateFilterControls label="View period" value={viewFilter} onChange={setViewFilter} />
        {viewFilter.period === "currentYear" && (
          <label>
            Year to show
            <input type="number" value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} />
          </label>
        )}
        <span className="bsToolbarLabel">{periodRange.label}</span>
      </section>

      <section className="bsPeriodStrip">
        <div className="bsPeriodItem">
          <span>Income</span>
          <strong className="moneyIn">{money(periodTotals.income)}</strong>
        </div>
        <div className="bsPeriodItem">
          <span>Expenses</span>
          <strong className="moneyOut">{money(periodTotals.expense)}</strong>
        </div>
        <div className="bsPeriodItem">
          <span>Saved</span>
          <strong className={periodTotals.saved < 0 ? "moneyOut" : "moneyIn"}>{money(periodTotals.saved)}</strong>
        </div>
        <div className="bsPeriodItem">
          <span>Savings rate</span>
          <strong>{periodTotals.income ? `${Math.round((periodTotals.saved / periodTotals.income) * 100)}%` : "-"}</strong>
          {periodTotals.income > 0 && (
            <i className="bsRateBar"><b style={{ width: `${Math.min(100, Math.max(0, (periodTotals.saved / periodTotals.income) * 100))}%` }} /></i>
          )}
        </div>
      </section>

      <section className="middleGrid bsGrid">
        <div className="panel bsPanel">
          <h2>Month by month <span>({periodRange.label})</span></h2>
          <div className="tableWrap">
            <table className="bsMonthTable">
              <thead>
                <tr><th>Month</th><th>Income</th><th>Expenses</th><th>Saved</th></tr>
              </thead>
              <tbody>
                {monthData.map((month) => {
                  const saved = month.income - month.expense;
                  const empty = !month.income && !month.expense;
                  const classes = [empty && "isEmpty", month.key === currentMonthKey && "isCurrent"].filter(Boolean).join(" ");
                  return (
                    <tr key={month.key} className={classes || undefined}>
                      <td>{month.name} <small>{month.year}</small></td>
                      <td className={month.income ? "moneyIn" : ""}>{month.income ? money(month.income) : "–"}</td>
                      <td className={month.expense ? "moneyOut" : ""}>{month.expense ? money(month.expense) : "–"}</td>
                      <td>
                        {empty ? "–" : (
                          <span className={saved < 0 ? "bsPill negative" : "bsPill"}>{saved > 0 ? "+" : ""}{money(saved)}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <div className="panel bsPanel">
          <h2>Spending by category <span>({periodRange.label})</span></h2>
          <div className="bsCategoryList">
            <div className="bsCategoryScroll">
              {categoryTotals.length ? (
                categoryTotals.map(([name, value], index) => {
                  const share = categorySpend ? (value / categorySpend) * 100 : 0;
                  const color = pieColors[index % pieColors.length];
                  return (
                    <div className="bsCategory" key={name}>
                      <div className="bsCategoryTop">
                        <span><i style={{ background: color }} />{name}</span>
                        <strong>{money(value)}</strong>
                      </div>
                      <div className="bsCategoryBar"><b style={{ width: `${share}%`, background: color }} /></div>
                      <small>{share.toFixed(1)}% of spending</small>
                    </div>
                  );
                })
              ) : (
                <p className="bsEmpty">No spending for {periodRange.label}</p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="chartCard panel">
        <h2>Income vs Expenses</h2>
        <div className="barChart">
          {monthData.map((month) => (
            <div className="barMonth" key={month.key}>
              <div className="bars">
                <i className="incomeBar" style={{ height: barHeight(month.income) }} />
                <i className="expenseBar" style={{ height: barHeight(month.expense) }} />
              </div>
              <span>{month.name.slice(0, 3)}{spansYears && ` ${String(month.year).slice(2)}`}</span>
            </div>
          ))}
        </div>
        <div className="legend">
          <i />Income <i />Expenses
        </div>
      </section>

      <section className="chartCard pieChartCard panel">
        <h2>Expense distribution <span>({pieLabel})</span></h2>
        <div className="bankHeaderActions pieFilters">
          <DateFilterControls
            value={pieFilter}
            onChange={setPieFilter}
            extraOptions={[{ value: FOLLOW_PAGE, label: "Same as view period" }]}
          />
        </div>
        {pieChart.total > 0 ? (
          <div className="pieChartContent">
            <div className="pieChart" style={{ background: pieChart.gradient }} role="img" aria-label="Pie chart of expenses by category">
              <div className="pieChartCenter">
                <strong>{money(pieChart.total)}</strong>
                <span>Total expenses</span>
              </div>
            </div>
            <div className="pieLegend">
              {pieChart.rows.map((row) => (
                <div className="pieLegendRow" key={row.name}>
                  <span className="pieColor" style={{ background: row.color }} />
                  <span className="pieName">{row.name}</span>
                  <strong>{row.percentage.toFixed(1)}%</strong>
                  <span className="pieValue">{money(row.value)}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="pieEmpty">No expense data for current period</p>
        )}
      </section>
    </>
  );
}

type Tone = "blue" | "teal" | "indigo" | "red" | "amber" | "net";

/** One figure in the Summary: coloured icon, label and amount. */
function StatTile({ tone, icon, label, value, highlight = false, negative = false }: {
  tone: Tone; icon: ReactNode; label: string; value: number; highlight?: boolean; negative?: boolean;
}) {
  return (
    <div className={`bsStat tone-${tone}${highlight ? " highlight" : ""}${negative ? " negative" : ""}`}>
      <span className="bsStatIcon" aria-hidden="true">{icon}</span>
      <div>
        <span className="bsStatLabel">{label}</span>
        <strong className="bsStatValue">{money(value)}</strong>
      </div>
    </div>
  );
}

const glyph = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const BankGlyph = () => <svg {...glyph}><path d="M3 10 12 4l9 6" /><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" /><path d="M3 20h18" /></svg>;
const CashGlyph = () => <svg {...glyph}><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9.5v5M18 9.5v5" /></svg>;
const CoinsGlyph = () => <svg {...glyph}><ellipse cx="9" cy="7" rx="5.5" ry="2.5" /><path d="M3.5 7v4c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5V7" /><path d="M9.5 16.3c.9.3 2 .5 3.2.5 3 0 5.5-1.1 5.5-2.5v-4" /><path d="M14.5 11.8c2.2.2 3.7.9 3.7 1.7" /></svg>;
const ArrowGlyph = ({ down = false }: { down?: boolean }) => (
  <svg {...glyph}>{down ? <><path d="M17 7 7 17" /><path d="M16 17H7V8" /></> : <><path d="M7 17 17 7" /><path d="M8 7h9v9" /></>}</svg>
);
const ChartGlyph = () => <svg {...glyph}><path d="M3 20h18" /><path d="m4 15 5-5 4 3 7-7" /><path d="M15 6h5v5" /></svg>;

