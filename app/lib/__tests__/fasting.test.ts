import { describe, expect, it } from "vitest";
import { fastInfo, hijriLabel, shiftHijri, upcomingFasts, type FastDay } from "../fasting";

const day = (date: string, d: number, month: number): FastDay => ({ date, hijri: { day: d, month, year: 1448 }, fajr: "05:15", maghrib: "17:17" });

describe("sunnah fasts", () => {
  it("finds Monday, Thursday and Ayyam al-Bid", () => {
    expect(fastInfo(day("2026-12-21", 11, 7)).kinds).toEqual(["monday"]); // Monday 21 Dec
    expect(fastInfo(day("2026-12-22", 12, 7)).kinds).toEqual([]); // Tuesday
    expect(fastInfo(day("2026-12-23", 13, 7)).kinds).toEqual(["bid"]); // Wednesday
    expect(fastInfo(day("2026-12-24", 14, 7)).kinds).toEqual(["thursday", "bid"]);
    expect(fastInfo(day("2026-12-25", 15, 7)).kinds).toEqual(["bid"]);
  });

  it("leaves out Eid, Tashriq and Ramadan", () => {
    expect(fastInfo(day("2027-03-11", 1, 10))).toMatchObject({ kinds: [], forbidden: "Eid al-Fitr" }); // a Thursday
    expect(fastInfo(day("2027-05-20", 13, 12))).toMatchObject({ kinds: [], forbidden: "Days of Tashriq" }); // 13 Dhul Hijjah, Thursday
    expect(fastInfo(day("2027-02-15", 13, 9))).toMatchObject({ kinds: [], ramadan: true });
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
});
