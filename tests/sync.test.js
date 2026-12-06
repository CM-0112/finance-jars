// Tests for src/sync.js: app data <-> database rows, and working out what changed.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { toRows, fromRows, diff, isEmptyDiff, summarize } from "../src/sync.js";

const sample = () => JSON.parse(readFileSync(new URL("./fixtures/sample.json", import.meta.url)));

describe("app data and rows", () => {
  it("round-trip without losing or changing anything", () => {
    const s = sample();
    expect(fromRows(toRows(s))).toEqual(s);
  });
  it("store jar order, deposit kind and the Extra money flag", () => {
    const r = toRows(sample());
    expect(r.jars.map(j => j.sort_order)).toEqual([0, 1, 2, 3, 4, 5]);
    const gift = r.expenses.find(e => e.id === "e14");
    expect(gift).toMatchObject({ kind: "deposit", extra: true, jar_id: "ff" });
    const rent = r.expenses.find(e => e.id === "e01");
    expect(rent).toMatchObject({ kind: null, extra: false, paid_with: "Cash / Debit" });
  });
  it("read numbers that arrive as text from the database", () => {
    const rows = toRows(sample());
    rows.expenses[0].amount = "1200.00";
    rows.jars[0].pct = "10.00";
    const s = fromRows(rows);
    expect(s.expenses[0].amount).toBe(1200);
    expect(s.jars[0].pct).toBe(10);
  });
  it("keep refunds negative and round to cents", () => {
    const s = sample();
    s.expenses.push({ id: "x", date: "2026-04-05", jarId: "play", amount: 10.005, note: "", paidWith: "Cash / Debit", cardName: "" });
    const r = toRows(s);
    expect(r.expenses.find(e => e.id === "e09").amount).toBe(-50);
    expect(r.expenses.find(e => e.id === "x").amount).toBe(10.01);
  });
  it("put jars back in their saved order", () => {
    const rows = toRows(sample());
    rows.jars.reverse();
    expect(fromRows(rows).jars.map(j => j.id)).toEqual(["ff", "lts", "edu", "play", "give", "nec"]);
  });
});

describe("what changed", () => {
  it("is nothing when the data is the same", () => {
    const r = toRows(sample());
    expect(isEmptyDiff(diff(r, toRows(sample())))).toBe(true);
  });
  it("sends everything as new for an empty account", () => {
    const d = diff(null, toRows(sample()));
    expect(d.jars.added).toHaveLength(6);
    expect(d.income.added).toHaveLength(8);
    expect(d.expenses.added).toHaveLength(18);
  });
  it("finds one added, one edited and one deleted entry", () => {
    const before = sample();
    const after = sample();
    after.expenses.push({ id: "new1", date: "2026-04-10", jarId: "play", amount: 12, note: "Lunch", paidWith: "Credit card", cardName: "Visa" });
    after.expenses.find(e => e.id === "e04").amount = 90;
    after.income = after.income.filter(i => i.id !== "i8");
    const d = diff(toRows(before), toRows(after));
    expect(d.expenses.added.map(r => r.id)).toEqual(["new1"]);
    expect(d.expenses.changed.map(r => r.id)).toEqual(["e04"]);
    expect(d.income.removed).toEqual(["i8"]);
    expect(d.jars).toEqual({ added: [], changed: [], removed: [] });
  });
  it("treats reordering jars as a change to their order", () => {
    const before = sample();
    const after = sample();
    after.jars.reverse();
    expect(diff(toRows(before), toRows(after)).jars.changed).toHaveLength(6);
  });
  it("marks every entry deleted when all data is erased", () => {
    const after = sample();
    after.income = []; after.expenses = [];
    const d = diff(toRows(sample()), toRows(after));
    expect(d.income.removed).toHaveLength(8);
    expect(d.expenses.removed).toHaveLength(18);
  });
});

describe("import summary", () => {
  it("counts entries and totals income, spending and savings", () => {
    expect(summarize(sample())).toEqual({
      jars: 6, incomeCount: 8, expenseCount: 18,
      income: 16300,
      spent: 1200 * 3 + 85.4 + 42.1 + 63.25 + 24 + 150 - 50 + 49.99 + 100 + 80 + 30 + 12.5,
      saved: 200 + 150 + 300 + 120,
    });
  });
});
