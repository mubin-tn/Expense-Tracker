import { describe, expect, it } from "vitest";
import { fastInfo, hijriLabel, ramadanCountdown, ramadanStart, shiftHijri, upcomingFasts, type FastDay } from "../fasting";

const day = (date: string, d: number, month: number): FastDay => ({ date, hijri: { day: d, month, year: 1448 }, fajr: "05:15", maghrib: "17:17" });

describe("sunnah fasts", () => {
  it("finds Monday, Thursday and Ayyam al-Bid", () => {
    expect(fastInfo(day("2026-12-21", 11, 7)).kinds).toEqual(["monday"]); // Monday 21 Dec
    expect(fastInfo(day("2026-12-22", 12, 7)).kinds).toEqual([]); // Tuesday
    expect(fastInfo(day("2026-12-23", 13, 7)).kinds).toEqual(["bid"]); // Wednesday
    expect(fastInfo(day("2026-12-24", 14, 7)).kinds).toEqual(["thursday", "bid"]);
    expect(fastInfo(day("2026-12-25", 15, 7)).kinds).toEqual(["bid"]);
  });

  it("leaves out Eid and Tashriq; Ramadan is only Ramadan", () => {
    expect(fastInfo(day("2027-03-11", 1, 10))).toMatchObject({ kinds: [], forbidden: "Eid al-Fitr" }); // a Thursday
    expect(fastInfo(day("2027-05-20", 13, 12))).toMatchObject({ kinds: [], forbidden: "Days of Tashriq" }); // 13 Dhul Hijjah, Thursday
    expect(fastInfo(day("2027-02-15", 13, 9))).toMatchObject({ kinds: ["ramadan"], ramadan: true }); // a Monday
  });

  it("finds Arafah, Tasu'a and Ashura, and Shawwal after Eid", () => {
    expect(fastInfo(day("2027-05-15", 9, 12)).kinds).toEqual(["arafah"]); // Saturday
    expect(fastInfo(day("2027-06-14", 9, 1)).kinds).toEqual(["tasua", "monday"]);
    expect(fastInfo(day("2027-06-15", 10, 1)).kinds).toEqual(["ashura"]);
    expect(fastInfo(day("2027-03-12", 2, 10)).kinds).toEqual(["shawwal"]); // Friday
    expect(fastInfo(day("2027-03-24", 14, 10)).kinds).toEqual(["shawwal", "bid"]); // Wednesday
  });

  it("finds the first day of Ramadan", () => {
    const days = [day("2027-02-06", 29, 8), day("2027-02-07", 30, 8), day("2027-02-08", 1, 9), day("2027-02-09", 2, 9)];
    expect(ramadanStart(days, "2027-02-06")?.date).toBe("2027-02-08");
    expect(ramadanStart(days, "2027-02-09")).toBeNull();
  });

  it("shifts Saudi dates to Bangladesh (a day behind)", () => {
    const saudi = [day("2026-12-09", 29, 6), day("2026-12-10", 1, 7), day("2026-12-11", 2, 7), day("2026-12-12", 3, 7)];
    const bd = shiftHijri(saudi, -1);
    expect(bd.map((item) => [item.date, item.hijri.day, item.hijri.month])).toEqual([
      ["2026-12-10", 29, 6],
      ["2026-12-11", 1, 7], // Rajab began in Bangladesh on 11 December 2026
      ["2026-12-12", 2, 7],
    ]);
    expect(shiftHijri(saudi, 0)).toHaveLength(4);
  });

  it("lists the next fast days", () => {
    const days = [day("2026-12-21", 11, 7), day("2026-12-22", 12, 7), day("2026-12-23", 13, 7), day("2026-12-24", 14, 7)];
    expect(upcomingFasts(days, "2026-12-22", 5).map(({ day: item }) => item.date)).toEqual(["2026-12-23", "2026-12-24"]);
    expect(hijriLabel(days[0].hijri)).toBe("11 Rajab 1448");
  });

  it("counts down to Ramadan, exactly when loaded, else roughly", () => {
    const shaban = [day("2027-02-06", 29, 8), day("2027-02-07", 30, 8), day("2027-02-08", 1, 9), day("2027-02-09", 2, 9)];
    expect(ramadanCountdown(shaban[0], shaban)).toEqual({ phase: "before", days: 2, date: "2027-02-08", exact: true });
    // 11 Rajab 1448 (21 Dec 2026): Ramadan began in Bangladesh on 9 Feb 2027 or so.
    const rough = ramadanCountdown(day("2026-12-21", 11, 7), []);
    expect(rough).toMatchObject({ phase: "before", exact: false });
    expect(rough.phase === "before" && rough.days).toBeGreaterThanOrEqual(48);
    expect(rough.phase === "before" && rough.days).toBeLessThanOrEqual(50);
    expect(ramadanCountdown(day("2027-02-12", 5, 9), [])).toEqual({ phase: "during", day: 5, left: 26, exact: false });
    const end = [day("2027-03-09", 29, 9), day("2027-03-10", 1, 10)];
    expect(ramadanCountdown(end[0], end)).toEqual({ phase: "during", day: 29, left: 1, exact: true });
  });
});
