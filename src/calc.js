// All money math for the app. Every function here is pure: it takes the saved data
// (`state`) and the period being viewed (`scope`) and returns numbers, never touching
// the page. The automated tests in tests/calc.test.js run against these functions.
//
// scope = { allTime: true }              -> everything ever logged
// scope = { allTime: false, month: "YYYY-MM" } -> one month

// Default jars and suggested split. Every name, type and percentage stays editable.
export const DEFAULTS = [
  { id: "ff",   name: "Financial Freedom", pct: 10, type: "accumulate", color: "#C9A227" },
  { id: "lts",  name: "Long-Term Savings", pct: 10, type: "accumulate", color: "#2A7F7A" },
  { id: "edu",  name: "Education",         pct: 10, type: "spend",      color: "#4C5BAE" },
  { id: "play", name: "Play",              pct: 10, type: "spend",      color: "#E0607E" },
  { id: "give", name: "Give",              pct: 5,  type: "spend",      color: "#8E6BB0" },
  { id: "nec",  name: "Necessities",       pct: 55, type: "spend",      color: "#3E6B8C" },
];

// ---------- Entries ----------
export const isDep = e => e.kind === "deposit";
// deposit of money from outside the budget
export const isExtra = e => isDep(e) && !!e.extra;
// money spent (deposits are transfers between your own buckets, not spending)
export const spentAmt = e => (isDep(e) ? 0 : (+e.amount || 0));
// effect on an accumulating jar: deposits fill it, withdrawals empty it
export const jarDelta = e => (isDep(e) ? (+e.amount || 0) : -(+e.amount || 0));

// ---------- Dates ----------
export const ym = d => (d || "").slice(0, 7);
export function shiftMonth(m, delta) {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(y, mo - 1 + delta, 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}
export function parseDate(s) {
  const p = (s || "").split("-").map(Number);
  return new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
}
export const inScope = (scope, d) => scope.allTime || ym(d) === scope.month;

// ---------- Income ----------
// Portion of an income entry earned in calendar month targetYM, splitting the amount evenly
// across the days of its earned period (falls back to the received date when no valid period is set).
export function earnedInMonth(entry, targetYM) {
  const amt = +entry.amount || 0;
  let start, end;
  if (entry.earnedStart && entry.earnedEnd && entry.earnedEnd >= entry.earnedStart) {
    start = entry.earnedStart; end = entry.earnedEnd;
  } else {
    start = end = entry.date;
  }
  if (!start || !end) return 0;
  const e = parseDate(end);
  let total = 0, hit = 0;
  for (let d = parseDate(start); d <= e; d.setDate(d.getDate() + 1)) {
    total++;
    if (d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") === targetYM) hit++;
  }
  return total > 0 ? (amt * hit) / total : 0;
}

// Income available to allocate in the scope: all income (all time), or income earned in the
// previous month (a specific month is funded by the month before it).
export function fundingIncome(state, scope) {
  if (scope.allTime) return state.income.reduce((s, i) => s + (+i.amount || 0), 0);
  const prev = shiftMonth(scope.month, -1);
  return state.income.reduce((s, i) => s + earnedInMonth(i, prev), 0);
}

// ---------- Jars ----------
// Numbers shown on one jar card.
// Spending jar:     alloc, spent, remaining (alloc - spent), fill 0..1, over
// Accumulating jar: alloc (the goal), saved (deposits - withdrawals in scope),
//                   balance (running total through the viewed month; null in All time),
//                   fill 0..1, neg, goalMet
export function jarSummary(state, scope, jar) {
  const clamp = v => Math.max(0, Math.min(1, v));
  const alloc = fundingIncome(state, scope) * (jar.pct / 100);
  const mine = state.expenses.filter(e => e.jarId === jar.id);
  const spent = mine.filter(e => inScope(scope, e.date)).reduce((s, e) => s + spentAmt(e), 0);
  if (jar.type === "spend") {
    const remaining = alloc - spent;
    return {
      type: "spend", alloc, spent, remaining,
      fill: alloc > 0 ? clamp(remaining / alloc) : 0,
      over: remaining < -0.005,
    };
  }
  const saved = mine.filter(e => inScope(scope, e.date)).reduce((s, e) => s + jarDelta(e), 0);
  const balance = scope.allTime
    ? null
    : mine.filter(e => ym(e.date) <= scope.month).reduce((s, e) => s + jarDelta(e), 0);
  return {
    type: "accumulate", alloc, saved, balance,
    fill: alloc > 0 ? clamp(saved / alloc) : 0,
    neg: saved < -0.005,
    goalMet: alloc > 0 && saved >= alloc - 0.005,
  };
}

// Total spent across spending jars in the scope.
export function totalSpending(state, scope) {
  return state.jars
    .filter(j => j.type === "spend")
    .reduce((s, j) => s + jarSummary(state, scope, j).spent, 0);
}

// ---------- Header stats ----------
// Account balance = received income minus all spending, plus extra deposits (outside money),
// carried forward through the end of the scope.
export function accountBalance(state, scope) {
  const upTo = d => scope.allTime || ym(d) <= scope.month;
  const inc = state.income.filter(i => upTo(i.date)).reduce((s, i) => s + (+i.amount || 0), 0);
  const exp = state.expenses.filter(e => upTo(e.date)).reduce((s, e) => s + spentAmt(e), 0);
  const extra = state.expenses.filter(e => isExtra(e) && upTo(e.date)).reduce((s, e) => s + (+e.amount || 0), 0);
  return inc - exp + extra;
}

// Left to sweep = the scope's budget minus spending from spending jars minus budget-funded deposits.
// Zero means every dollar of the month was spent or moved to savings. Withdrawals (spent from savings)
// and extra deposits (outside money) don't come from the month's budget, so they don't count.
export function leftToSweep(state, scope) {
  const spendIds = new Set(state.jars.filter(j => j.type === "spend").map(j => j.id));
  let out = 0;
  state.expenses.filter(e => inScope(scope, e.date)).forEach(e => {
    if (isDep(e)) { if (!e.extra) out += (+e.amount || 0); }
    else if (spendIds.has(e.jarId)) out += (+e.amount || 0);
  });
  const pctSum = state.jars.reduce((s, j) => s + (+j.pct || 0), 0);
  return (fundingIncome(state, scope) * pctSum) / 100 - out;
}
// Under 5 cents counts as swept: splitting paychecks across days leaves a few cents of rounding.
export const isSwept = amount => Math.abs(amount) < 0.05;

// Totals of credit-card spending in scope, grouped by card name (case-insensitive, trimmed).
export function cardTotals(state, scope) {
  const map = {};
  state.expenses
    .filter(e => !isDep(e) && e.paidWith === "Credit card" && inScope(scope, e.date))
    .forEach(e => {
      const raw = (e.cardName || "").trim() || "Credit card";
      const key = raw.toLowerCase();
      if (!map[key]) map[key] = { name: raw, total: 0 };
      map[key].total += +e.amount || 0;
    });
  return Object.values(map).sort((a, b) => b.total - a.total);
}

// ---------- Saved data ----------
// v2: accumulating jars start empty and fill with deposits (kind:"deposit", positive amount).
// Older data stored money put into an accumulating jar as a negative expense; convert those once.
export function migrate(st) {
  if ((st.v || 1) >= 2) return false;
  const acc = new Set(st.jars.filter(j => j.type === "accumulate").map(j => j.id));
  st.expenses.forEach(e => {
    if (!e.kind && acc.has(e.jarId) && (+e.amount || 0) < 0) {
      e.kind = "deposit"; e.amount = Math.abs(+e.amount); e.paidWith = ""; e.cardName = "";
    }
  });
  st.v = 2;
  return true;
}
