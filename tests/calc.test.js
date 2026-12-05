// Tests for the money math in src/calc.js.
// They use tests/fixtures/sample.json: made-up data (no real finances) shaped like real use:
// paychecks whose earned periods cross month and year boundaries, a paycheck estimate,
// rent, card purchases under differently typed card names, a refund, normal and extra
// deposits, a withdrawal from savings and a future-dated purchase.
// Expected numbers are worked out by hand in the comments next to them.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import * as calc from "../src/calc.js";

const sample = () => JSON.parse(readFileSync(new URL("./fixtures/sample.json", import.meta.url)));
const month = m => ({ allTime: false, month: m });
const ALL = { allTime: true };
const jar = (state, id) => state.jars.find(j => j.id === id);

describe("earned periods", () => {
  const pay = { date: "2026-01-09", amount: 2000, earnedStart: "2025-12-29", earnedEnd: "2026-01-02" };
  it("splits a paycheck by days across a year boundary", () => {
    // 5 earned days: Dec 29, 30, 31 and Jan 1, 2
    expect(calc.earnedInMonth(pay, "2025-12")).toBeCloseTo(1200, 2);
    expect(calc.earnedInMonth(pay, "2026-01")).toBeCloseTo(800, 2);
    expect(calc.earnedInMonth(pay, "2026-02")).toBe(0);
  });
  it("uses the received date when there is no earned period", () => {
    const est = { date: "2026-04-30", amount: 2500, earnedStart: null, earnedEnd: null };
    expect(calc.earnedInMonth(est, "2026-04")).toBe(2500);
  });
  it("ignores an earned period that ends before it starts", () => {
    const bad = { date: "2026-03-05", amount: 100, earnedStart: "2026-02-10", earnedEnd: "2026-02-01" };
    expect(calc.earnedInMonth(bad, "2026-03")).toBe(100);
  });
});

describe("income to allocate", () => {
  const s = sample();
  it("funds each month with the previous month's earnings", () => {
    expect(calc.fundingIncome(s, month("2026-01"))).toBeCloseTo(1200, 2); // Dec share of the Jan 9 paycheck
    expect(calc.fundingIncome(s, month("2026-02"))).toBeCloseTo(4800, 2); // 800 + 2000 + 2000
    expect(calc.fundingIncome(s, month("2026-03"))).toBeCloseTo(4000, 2); // 2000 + 2000
    expect(calc.fundingIncome(s, month("2026-04"))).toBeCloseTo(2600, 2); // 1800 + 2 of 5 days of 2000
    expect(calc.fundingIncome(s, month("2026-05"))).toBeCloseTo(3700, 2); // 3 of 5 days of 2000 + 2500 estimate
  });
  it("uses all income in All time", () => {
    expect(calc.fundingIncome(s, ALL)).toBeCloseTo(16300, 2);
  });
});

describe("spending jars", () => {
  const s = sample();
  it("shows budget, spent and remaining", () => {
    const r = calc.jarSummary(s, month("2026-02"), jar(s, "play"));
    expect(r.alloc).toBeCloseTo(480, 2); // 10% of 4800
    expect(r.spent).toBeCloseTo(24, 2);
    expect(r.remaining).toBeCloseTo(456, 2);
    expect(r.over).toBe(false);
  });
  it("nets refunds against spending", () => {
    const r = calc.jarSummary(s, month("2026-03"), jar(s, "play"));
    expect(r.spent).toBeCloseTo(100, 2); // 150 concert - 50 refund
  });
  it("flags a jar that goes over budget", () => {
    const r = calc.jarSummary(s, month("2026-04"), jar(s, "nec"));
    // budget 55% of 2600 = 1430; spent 1200 rent + 12.50 pharmacy
    expect(r.remaining).toBeCloseTo(217.5, 2);
    const jan = calc.jarSummary(s, month("2026-01"), jar(s, "nec"));
    expect(jan.over).toBe(false);
    const tight = { ...s, jars: s.jars.map(j => (j.id === "nec" ? { ...j, pct: 40 } : j)) };
    expect(calc.jarSummary(tight, month("2026-04"), jar(tight, "nec")).over).toBe(true); // 1040 budget
  });
  it("totals spending across spending jars only", () => {
    // Feb: 1200 + 85.40 + 42.10 + 24 + 49.99 + 100; deposits are not spending
    expect(calc.totalSpending(s, month("2026-02"))).toBeCloseTo(1501.49, 2);
    // Mar: the 80 withdrawal from Long-Term Savings is not in a spending jar
    expect(calc.totalSpending(s, month("2026-03"))).toBeCloseTo(1363.25, 2);
  });
});

describe("accumulating jars", () => {
  const s = sample();
  it("start empty and fill with deposits", () => {
    const r = calc.jarSummary(s, month("2026-02"), jar(s, "ff"));
    expect(r.alloc).toBeCloseTo(480, 2); // goal
    expect(r.saved).toBeCloseTo(200, 2);
    expect(r.balance).toBeCloseTo(200, 2);
    expect(r.goalMet).toBe(false);
  });
  it("count extra deposits in the jar", () => {
    const r = calc.jarSummary(s, month("2026-03"), jar(s, "ff"));
    expect(r.saved).toBeCloseTo(300, 2);
    expect(r.balance).toBeCloseTo(500, 2); // 200 in Feb + 300 in Mar
  });
  it("subtract withdrawals and carry the balance forward", () => {
    const r = calc.jarSummary(s, month("2026-03"), jar(s, "lts"));
    expect(r.saved).toBeCloseTo(40, 2); // 120 deposit - 80 withdrawal
    expect(r.balance).toBeCloseTo(190, 2); // 150 + 120 - 80
    const apr = calc.jarSummary(s, month("2026-04"), jar(s, "lts"));
    expect(apr.saved).toBe(0);
    expect(apr.balance).toBeCloseTo(190, 2);
  });
  it("mark the goal met once saved reaches it", () => {
    const met = calc.jarSummary(s, month("2026-01"), { ...jar(s, "ff"), pct: 0.1 });
    expect(met.goalMet).toBe(false); // nothing saved in January
    const s2 = { ...s, expenses: [...s.expenses, { id: "x", date: "2026-02-28", jarId: "ff", amount: 280, kind: "deposit" }] };
    expect(calc.jarSummary(s2, month("2026-02"), jar(s2, "ff")).goalMet).toBe(true); // 200 + 280 = 480
  });
  it("show no running balance in All time", () => {
    expect(calc.jarSummary(s, ALL, jar(s, "lts")).balance).toBeNull();
  });
});

describe("left to sweep", () => {
  const s = sample();
  it("is the budget minus spending minus budget-funded deposits", () => {
    // Feb: 4800 - 1501.49 spending - 350 deposits
    expect(calc.leftToSweep(s, month("2026-02"))).toBeCloseTo(2948.51, 2);
  });
  it("ignores extra deposits and withdrawals", () => {
    // Mar: 4000 - 1363.25 spending - 120 deposit; the 300 extra and the 80 withdrawal don't count
    expect(calc.leftToSweep(s, month("2026-03"))).toBeCloseTo(2516.75, 2);
  });
  it("reaches zero when leftovers are swept into savings", () => {
    const swept = { ...s, expenses: [...s.expenses, { id: "x", date: "2026-03-31", jarId: "ff", amount: 2516.75, kind: "deposit" }] };
    expect(calc.isSwept(calc.leftToSweep(swept, month("2026-03")))).toBe(true);
  });
  it("treats under 5 cents as swept", () => {
    expect(calc.isSwept(0.04)).toBe(true);
    expect(calc.isSwept(-0.03)).toBe(true);
    expect(calc.isSwept(0.05)).toBe(false);
  });
});

describe("account balance", () => {
  const s = sample();
  it("is income received minus spending, plus extra deposits, through the viewed month", () => {
    // through Mar: income 11,800; spending 1501.49 + 1363.25 + 80 withdrawal; +300 extra
    expect(calc.accountBalance(s, month("2026-03"))).toBeCloseTo(9155.26, 2);
  });
  it("is not changed by normal deposits", () => {
    const more = { ...s, expenses: [...s.expenses, { id: "x", date: "2026-03-31", jarId: "ff", amount: 999, kind: "deposit" }] };
    expect(calc.accountBalance(more, month("2026-03"))).toBeCloseTo(9155.26, 2);
  });
});

describe("credit card totals", () => {
  const s = sample();
  it("groups card names ignoring case and spaces, largest first", () => {
    const feb = calc.cardTotals(s, month("2026-02"));
    expect(feb.map(c => c.name)).toEqual(["Visa", "Mastercard"]);
    expect(feb[0].total).toBeCloseTo(177.49, 2); // 85.40 "Visa" + 42.10 "visa " + 49.99
  });
  it("includes withdrawals and refunds paid by card", () => {
    const mar = calc.cardTotals(s, month("2026-03"));
    expect(mar.find(c => c.name === "Mastercard").total).toBeCloseTo(143.25, 2); // 63.25 + 80
    expect(mar.find(c => c.name === "Visa").total).toBeCloseTo(100, 2); // 150 - 50
  });
  it("labels a card with no name as Credit card", () => {
    expect(calc.cardTotals(s, month("2026-04"))).toEqual([{ name: "Credit card", total: 12.5 }]);
  });
});

describe("saved data", () => {
  it("converts old negative entries in accumulating jars into deposits once", () => {
    const old = {
      jars: [{ id: "lts", type: "accumulate" }, { id: "play", type: "spend" }],
      expenses: [
        { id: "a", jarId: "lts", amount: -304, paidWith: "Cash / Debit", cardName: "" },
        { id: "b", jarId: "play", amount: -20 },
      ],
    };
    expect(calc.migrate(old)).toBe(true);
    expect(old.expenses[0]).toMatchObject({ kind: "deposit", amount: 304, paidWith: "" });
    expect(old.expenses[1]).toEqual({ id: "b", jarId: "play", amount: -20 }); // refunds in spending jars stay
    expect(calc.migrate(old)).toBe(false);
  });
  it("ships six default jars that add up to 100%", () => {
    expect(calc.DEFAULTS).toHaveLength(6);
    expect(calc.DEFAULTS.reduce((s, j) => s + j.pct, 0)).toBe(100);
  });
});
