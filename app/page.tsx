"use client";

import { useMemo, useState } from "react";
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
  const [viewFilter, setViewFilter] = useState<DateFilter>({ period: "currentYear", from: "", to: "" });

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

  const barHeight = (value: number) => `${Math.min(100, Math.max(3, (value / chartMaximum) * 100))}%`;

  return (
    <>
      <section className="summaryCard">
        <div className="summaryTitle">
          Summary <span>All time</span>
        </div>
        <div className="summaryGrid">
          <div><span>Bank balance</span><strong>{money(bank)}</strong></div>
          <div><span>Cash in hand</span><strong>{money(cash)}</strong></div>
          <div><span>Total money</span><strong>{money(bank + cash)}</strong></div>
          <div><span>Loans still owed</span><strong>{money(loansStillOwed)}</strong></div>
          <div><span>Loans owed to me</span><strong>{money(loansOwedToMe)}</strong></div>
          <div className="net">
            <span>Net worth</span>
            <strong>{money(bank + cash - loansStillOwed + loansOwedToMe)}</strong>
          </div>
        </div>
      </section>

      <section className="controls">
        <DateFilterControls label="View period" value={viewFilter} onChange={setViewFilter} />
        {viewFilter.period === "currentYear" && (
          <label>
            Year to show
            <input type="number" value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} />
          </label>
        )}
      </section>

      <section className="middleGrid">
        <div className="panel monthlyPanel">
          <h2>Month by month <span>({periodRange.label})</span></h2>
          <div className="tableWrap">
            <table>
              <thead>
                <tr><th>Month</th><th>Income</th><th>Expenses</th><th>Saved / Expense</th></tr>
              </thead>
              <tbody>
                {monthData.map((month) => (
                  <tr key={month.key}>
                    <td>{month.name} {month.year}</td>
                    <td>{month.income ? money(month.income) : "-"}</td>
                    <td>{month.expense ? money(month.expense) : "-"}</td>
                    <td>{month.income || month.expense ? money(month.income - month.expense) : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="panel categoryPanel">
          <h2>Spending by category <span>({periodRange.label})</span></h2>
          <div className="categoryList">
            {categoryTotals.length ? (
              categoryTotals.map(([name, value]) => (
                <div key={name}>
                  <span>{name}</span>
                  <strong>{money(value)}</strong>
                </div>
              ))
            ) : (
              <p>No spending for {periodRange.label}</p>
            )}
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
