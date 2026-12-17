/**
 * A tiny calculator for amount fields: numbers, + − × ÷ (also * /), brackets
 * and a leading minus, with the usual precedence. No eval. Commas and spaces
 * are ignored (1,250 = 1250). Returns null for anything it cannot read.
 */
export function evaluateAmount(text: string): number | null {
  const source = text.replace(/[,\s]/g, "").replace(/[×xX]/g, "*").replace(/÷/g, "/").replace(/[−–]/g, "-");
  if (!source) return null;
  let at = 0;

  const peek = () => source[at];
  function number(): number | null {
    const match = /^(\d+\.?\d*|\.\d+)/.exec(source.slice(at));
    if (!match) return null;
    at += match[0].length;
    return Number(match[0]);
  }
  function factor(): number | null {
    if (peek() === "-" || peek() === "+") {
      const sign = source[at++] === "-" ? -1 : 1;
      const value = factor();
      return value === null ? null : sign * value;
    }
    if (peek() === "(") {
      at++;
      const value = sum();
      if (value === null || source[at++] !== ")") return null;
      return value;
    }
    return number();
  }
  function product(): number | null {
    let value = factor();
    while (value !== null && (peek() === "*" || peek() === "/")) {
      const op = source[at++];
      const next = factor();
      if (next === null) return null;
      value = op === "*" ? value * next : value / next;
    }
    return value;
  }
  function sum(): number | null {
    let value = product();
    while (value !== null && (peek() === "+" || peek() === "-")) {
      const op = source[at++];
      const next = product();
      if (next === null) return null;
      value = op === "+" ? value + next : value - next;
    }
    return value;
  }

  const result = sum();
  if (result === null || at !== source.length || !Number.isFinite(result)) return null;
  return Math.round(result * 100) / 100;
}

/** True when the text is a sum to work out, not just a plain number. */
export const isExpression = (text: string) => /\d\s*[-+*/×÷xX−–]\s*[\d.(]/.test(text) || /[()]/.test(text);
