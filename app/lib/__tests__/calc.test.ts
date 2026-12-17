import { describe, expect, it } from "vitest";
import { evaluateAmount, isExpression } from "../calc";

describe("evaluateAmount", () => {
  it.each([
    ["1250", 1250],
    ["1,250.50", 1250.5],
    ["1200+350", 1550],
    ["1200 - 200", 1000],
    ["100+50*2", 200],
    ["(100+50)*2", 300],
    ["1000/3", 333.33],
    ["250×4", 1000],
    ["900÷3", 300],
    ["500−120", 380],
    ["-50+100", 50],
    [".5*4", 2],
  ])("%s = %d", (text, value) => {
    expect(evaluateAmount(text)).toBe(value);
  });

  it.each(["", "abc", "12+", "5/0", "(1+2", "1+2)", "2**3", "alert(1)"])("rejects %j", (text) => {
    expect(evaluateAmount(text)).toBeNull();
  });
});

describe("isExpression", () => {
  it("tells sums from plain numbers", () => {
    expect(isExpression("1200+350")).toBe(true);
    expect(isExpression("(5)")).toBe(true);
    expect(isExpression("1250")).toBe(false);
    expect(isExpression("-50")).toBe(false);
  });
});
