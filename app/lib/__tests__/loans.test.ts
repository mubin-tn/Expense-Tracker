import { describe, expect, it } from "vitest";
import type { Expense } from "../types";
import { byMostOwed, loanStatus, loanTotals, summarizeLoans } from "../loans";

let id = 0;
const row = (type: string, amount: number, date: string, person = "Amir"): Expense => ({
  id: ++id, title: `${type} ${person}`, amount, type, category: type, account: "Cash",
  moneyIn: 0, moneyOut: 0, notes: "", person, createdAt: `${date}T12:00:00`,
});
const year2026 = { start: new Date(2026, 0, 1), end: new Date(2026, 11, 31, 23, 59, 59) };

describe("summarizeLoans", () => {
  it("splits activity before the period into the starting balance", () => {
    const [amir] = summarizeLoans([
      row("Loan Taken", 10000, "2025-06-01"),
      row("Loan Taken", 10000, "2026-02-01"),
      row("Loan Repayment", 20000, "2026-05-01"),
    ], year2026);
    expect(amir.start.owe).toBe(10000);
    expect(amir.period).toMatchObject({ taken: 10000, repaid: 20000 });
    // start + taken − repaid = now
    expect(amir.start.owe + amir.period.taken - amir.period.repaid).toBe(amir.owe);
    expect(amir.owe).toBe(0);
    expect(amir.status).toBe("settled");
  });

  it("shows an overpayment instead of hiding it", () => {
    const [amir] = summarizeLoans([row("Loan Taken", 10000, "2026-02-01"), row("Loan Repayment", 20000, "2026-05-01")], year2026);
    expect(amir.owe).toBe(-10000);
    expect(amir.status).toBe("overpaidByMe");
    expect(amir.theyMustPay).toBe(10000);
    expect(amir.iMustPay).toBe(0);
  });

  it("nets what I owe a person against what they owe me", () => {
    const [amir] = summarizeLoans([
      row("Loan Taken", 1500, "2026-02-01"),
      row("Loan Given", 2000, "2026-03-01"), row("Loan Returned", 500, "2026-04-01"),
    ], year2026);
    expect(amir.owe).toBe(1500); // the columns keep both sides
    expect(amir.owed).toBe(1500);
    expect(amir.status).toBe("settled");
    expect(amir.iMustPay + amir.theyMustPay).toBe(0);
  });

  it("ignores rows after the period end", () => {
    const [faisal] = summarizeLoans([row("Loan Taken", 20000, "2026-03-01", "Faisal"), row("Loan Repayment", 5000, "2027-01-05", "Faisal")], year2026);
    expect(faisal.owe).toBe(20000);
    expect(faisal.total.repaid).toBe(0);
  });

  it("uses the description when an old row has no person", () => {
    const old = { ...row("Loan Taken", 500, "2026-01-02"), person: "", title: "  Rahim " };
    expect(summarizeLoans([old])[0].name).toBe("Rahim");
  });
});

describe("loanStatus", () => {
  it.each([
    [100, 0, "owe"], [0, 100, "owed"], [100, 50, "owe"], [50, 100, "owed"], [1500, 1500, "settled"], [0, 0, "settled"],
    [-100, 50, "owed"], [50, -100, "owe"],
    [-100, 0, "overpaidByMe"], [0, -100, "overpaidByThem"], [0.001, 0, "settled"],
  ] as const)("owe %d, owed %d → %s", (oweNow, owedNow, status) => {
    expect(loanStatus(oweNow, owedNow)).toBe(status);
  });
});

describe("loanTotals", () => {
  it("does not let one person's overpayment cancel another's debt", () => {
    const people = summarizeLoans([
      row("Loan Taken", 10000, "2026-02-01", "Amir"), row("Loan Repayment", 20000, "2026-03-01", "Amir"),
      row("Loan Taken", 20000, "2026-02-01", "Faisal"),
    ]);
    const totals = loanTotals(people);
    expect(totals.iOwe).toBe(20000);
    expect(totals.owedToMe).toBe(10000);
    expect(totals.net).toBe(-10000); // same as plain netting: 30,000 taken − 20,000 repaid
  });

  it("sorts the largest open amount first and settled people last", () => {
    const people = summarizeLoans([
      row("Loan Taken", 500, "2026-01-01", "Small"),
      row("Loan Taken", 900, "2026-01-01", "Settled"), row("Loan Repayment", 900, "2026-01-02", "Settled"),
      row("Loan Given", 5000, "2026-01-01", "Big"),
    ]).sort(byMostOwed);
    expect(people.map((person) => person.name)).toEqual(["Big", "Small", "Settled"]);
  });
});
