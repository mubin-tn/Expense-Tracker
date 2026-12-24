import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ADHKAR_ITEMS, ADHKAR_KEYS, adhkarComplete, counterFor, forTime, type AdhkarEntry, heatLevel, lastDays, monthDays, monthGrid, monthStats, monthToDate, shiftDay, shiftMonth, streak, sumDays, totalsByDay } from "../zikr";

describe("days", () => {
  it("shifts across months and years", () => {
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("lists the last days oldest first", () => {
    expect(lastDays("2026-12-03", 3)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
  });

  it("covers the month so far", () => {
    expect(monthToDate("2026-12-17")).toHaveLength(17);
    expect(monthToDate("2026-12-17")[0]).toBe("2026-12-01");
  });
});

describe("streak", () => {
  it("counts days in a row up to today", () => {
    expect(streak(new Set(["2026-12-15", "2026-12-16", "2026-12-17"]), "2026-12-17")).toBe(3);
  });

  it("does not break before today is done", () => {
    expect(streak(new Set(["2026-12-15", "2026-12-16"]), "2026-12-17")).toBe(2);
  });

  it("stops at a gap", () => {
    expect(streak(new Set(["2026-12-13", "2026-12-15", "2026-12-16"]), "2026-12-16")).toBe(2);
    expect(streak(new Set(), "2026-12-16")).toBe(0);
  });
});

describe("totals", () => {
  it("adds every zikr of a day", () => {
    const totals = totalsByDay([
      { dhikrId: 1, date: "2026-12-16", count: 33 },
      { dhikrId: 2, date: "2026-12-16", count: 100 },
      { dhikrId: 1, date: "2026-12-17", count: 10 },
    ]);
    expect(totals.get("2026-12-16")).toBe(133);
    expect(sumDays(totals, ["2026-12-16", "2026-12-17", "2026-12-18"])).toBe(143);
  });

  it("knows when the adhkar are all done", () => {
    expect(adhkarComplete(ADHKAR_KEYS)).toBe(true);
    expect(adhkarComplete(ADHKAR_KEYS.slice(1))).toBe(false);
    expect(adhkarComplete(undefined)).toBe(false);
  });
});

describe("adhkar text", () => {
  const entries = JSON.parse(readFileSync("public/data/adhkar.json", "utf8")) as AdhkarEntry[];

  it("has the full text of every checklist item, for both times", () => {
    for (const item of ADHKAR_ITEMS) {
      for (const order of item.orders) {
        const entry = entries.find((row) => row.order === order);
        expect(entry?.arabic, item.key).toBeTruthy();
        expect(forTime(entry!, "morning") && forTime(entry!, "evening"), item.key).toBe(true);
      }
    }
  });

  it("has a Bangla transliteration and meaning for every entry", () => {
    const bangla = JSON.parse(readFileSync("public/data/adhkar-bn.json", "utf8")) as { order: number; transliteration: string; meaning: string }[];
    expect(bangla.map((row) => row.order).sort((a, b) => a - b)).toEqual(entries.map((entry) => entry.order).sort((a, b) => a - b));
    expect(bangla.every((row) => /[\u0980-\u09FF]/.test(row.transliteration) && /[\u0980-\u09FF]/.test(row.meaning))).toBe(true);
  });

  it("splits morning-only and evening-only entries", () => {
    const morning = entries.filter((entry) => forTime(entry, "morning")).length;
    const evening = entries.filter((entry) => forTime(entry, "evening")).length;
    expect(morning + evening).toBeGreaterThan(entries.length);
    expect(entries.every((entry) => entry.count >= 1 && entry.translation)).toBe(true);
  });
});

describe("month dashboard", () => {
  it("lists a month's days, leap years included", () => {
    expect(monthDays("2026-12")).toHaveLength(31);
    expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
    expect(monthDays("2026-02").at(-1)).toBe("2026-02-28");
  });

  it("moves between months across years", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("lays a month out in Saturday-first weeks", () => {
    // 1 December 2026 is a Tuesday: Sat, Sun, Mon come before it.
    const grid = monthGrid("2026-12");
    expect(grid[0]).toEqual([null, null, null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(grid.every((week) => week.length === 7)).toBe(true);
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
  });

  it("shades days against the best one", () => {
    expect(heatLevel(0, 100)).toBe(0);
    expect(heatLevel(1, 100)).toBe(1);
    expect(heatLevel(60, 100)).toBe(3);
    expect(heatLevel(100, 100)).toBe(4);
  });

  it("sums the month so far", () => {
    const totals = new Map([["2026-12-01", 100], ["2026-12-03", 300], ["2026-12-20", 50]]);
    const stats = monthStats(totals, monthDays("2026-12"), "2026-12-04");
    expect(stats).toEqual({ total: 400, active: 2, elapsed: 4, average: 100, best: { day: "2026-12-03", value: 300 } });
  });
});

describe("adhkar that count on the zikr counter", () => {
  const list = [
    { id: 1, name: "SubhanAllah", arabic: "سُبْحَانَ اللّٰهِ", target: 33 },
    { id: 5, name: "Astaghfirullah", arabic: "أَسْتَغْفِرُ اللّٰهَ", target: 100 },
  ];
  it("adds the morning istighfar to Astaghfirullah, by name or by its Arabic", () => {
    expect(counterFor(33, list)?.id).toBe(5);
    expect(counterFor(33, [{ id: 9, name: "Istighfar", arabic: "أَسْتَغْفِرُ اللّٰهَ وَأَتُوبُ إِلَيْهِ", target: 100 }])?.id).toBe(9);
    expect(counterFor(33, [{ ...list[1], archived: true }])).toBeNull();
    expect(counterFor(34, list)).toBeNull();
  });
});
