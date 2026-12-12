import { describe, expect, it } from "vitest";
import type { Expense } from "../types";
import { balanceEffect, flowFor, transferRoute } from "../accounts";

let id = 0;
const row = (type: string, account: string, amount: number, sourceBank = "", destinationBank = "", money: "in" | "out" | "" = ""): Expense => ({
  id: ++id, title: type, amount, type, category: type, account, notes: "", createdAt: "2026-12-01T12:00:00",
  moneyIn: money === "in" ? amount : 0, moneyOut: money === "out" ? amount : 0, sourceBank, destinationBank,
});

const rows = [
  row("Income", "Bank", 50000, "DBBL", "DBBL", "in"),
  row("Bank to MFS", "Bank", 5000, "DBBL", "bKash"),
  row("MFS to Cash", "Mobile Banking", 2000, "bKash"),
  row("MFS Fee", "Mobile Banking", 37, "bKash", "bKash", "out"),
  row("Cash to MFS", "Mobile Banking", 1000, "", "Nagad"),
  row("MFS to MFS", "Mobile Banking", 500, "Nagad", "bKash"),
  row("MFS to Bank", "Mobile Banking", 1500, "bKash", "DBBL"),
  row("Expense", "Mobile Banking", 300, "Nagad", "Nagad", "out"),
  row("Expense", "Cash", 400, "", "", "out"),
  row("Opening Balance", "Cash", 1000),
];

describe("balanceEffect", () => {
  it("moves money between cash, bank and mobile banking without losing any", () => {
    const total = { cash: 0, bank: 0, mfs: 0 };
    for (const item of rows) {
      const effect = balanceEffect(item);
      total.cash += effect.cash; total.bank += effect.bank; total.mfs += effect.mfs;
    }
    expect(total).toEqual({ cash: 1600, bank: 46500, mfs: 2163 });
    // Only income, spending and the opening balance change the grand total.
    expect(total.cash + total.bank + total.mfs).toBe(50000 - 37 - 300 - 400 + 1000);
  });
});

describe("flowFor", () => {
  const net = (name: string, kind: "bank" | "mfs") =>
    rows.reduce((sum, item) => sum + (flowFor(item, name, kind) === "in" ? item.amount : flowFor(item, name, kind) === "out" ? -item.amount : 0), 0);

  it("gives each bank and wallet its own balance", () => {
    expect(net("DBBL", "bank")).toBe(46500);
    expect(net("bKash", "mfs")).toBe(1963);
    expect(net("Nagad", "mfs")).toBe(200);
  });

  it("ignores transactions of other accounts", () => {
    expect(flowFor(rows[0], "BRAC", "bank")).toBeNull();
    expect(flowFor(rows[8], "DBBL", "bank")).toBeNull();
  });
});

describe("transferRoute", () => {
  it("describes transfers and nothing else", () => {
    expect(transferRoute(rows[1])).toBe("DBBL → bKash");
    expect(transferRoute(rows[2])).toBe("bKash → Cash");
    expect(transferRoute(rows[0])).toBeNull();
  });
});
