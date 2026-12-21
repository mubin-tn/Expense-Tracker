import { describe, expect, it } from "vitest";
import { clock, dayPlan, formatLeft, nowIn, spanProgress, toMinutes } from "../prayerTimes";

const times = { Fajr: "05:10", Sunrise: "06:28", Dhuhr: "11:56", Asr: "15:40", Sunset: "17:20", Maghrib: "17:23", Isha: "18:40" };
const plan = dayPlan(times)!;
const at = (time: string) => toMinutes(time);

describe("prayer day plan", () => {
  it("reads times", () => {
    expect(toMinutes("05:10")).toBe(310);
    expect(toMinutes("05:10 (+06)")).toBe(310);
    expect(toMinutes("")).toBeNaN();
    expect(dayPlan({ ...times, Asr: "" })).toBeNull();
  });

  it("builds the windows and restricted times", () => {
    expect(plan.windows.fajr).toEqual({ start: at("05:10"), end: at("06:28") });
    expect(plan.windows.asr.end).toBe(at("17:20"));
    expect(plan.windows.isha.end).toBe(at("05:10") + 1440);
    expect(plan.restricted.map((item) => [item.key, clock(item.start), clock(item.end)])).toEqual([
      ["sunrise", "6:28 AM", "6:43 AM"],
      ["zawal", "11:46 AM", "11:56 AM"],
      ["sunset", "5:05 PM", "5:20 PM"],
    ]);
  });

  it("knows what time it is", () => {
    expect(nowIn(plan, at("05:30"))).toMatchObject({ kind: "prayer", key: "fajr" });
    expect(nowIn(plan, at("06:30"))).toMatchObject({ kind: "restricted", key: "sunrise" });
    expect(nowIn(plan, at("09:00"))).toBeNull(); // Duha: no fard prayer
    expect(nowIn(plan, at("11:50"))).toMatchObject({ kind: "restricted", key: "zawal" });
    expect(nowIn(plan, at("16:00"))).toMatchObject({ kind: "prayer", key: "asr" });
    expect(nowIn(plan, at("17:10"))).toMatchObject({ kind: "restricted", key: "sunset" });
    expect(nowIn(plan, at("17:21"))).toBeNull(); // between sunset and Maghrib
    expect(nowIn(plan, at("22:00"))).toMatchObject({ kind: "prayer", key: "isha" });
  });

  it("treats the small hours as last night's Isha", () => {
    const night = nowIn(plan, at("02:00"));
    expect(night).toMatchObject({ kind: "prayer", key: "isha" });
    expect(night?.span.end).toBe(at("05:10"));
    expect(spanProgress(night!.span, at("02:00"))).toBeGreaterThan(0.5);
  });

  it("formats time left", () => {
    expect(formatLeft(65)).toBe("1h 05m");
    expect(formatLeft(12.2)).toBe("13m");
    expect(formatLeft(0)).toBe("under a minute");
    expect(clock(0)).toBe("12:00 AM");
    expect(clock(13 * 60 + 5)).toBe("1:05 PM");
  });
});
