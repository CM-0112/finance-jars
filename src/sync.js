// Converting between the app's data and database rows, and working out what changed.
// Pure functions with no network or page access, so tests/sync.test.js can cover them.
//
// App data (what the screens use):   { v, jars: [...], income: [...], expenses: [...] }
// Rows (what the database stores):   { jars: [...], income: [...], expenses: [...] }

export const TABLES = ["jars", "income", "expenses"];

const num = v => Math.round((+v || 0) * 100) / 100; // the database keeps cents

// App data -> rows. Jars keep their order through sort_order.
export function toRows(state) {
  return {
    jars: state.jars.map((j, i) => ({
      id: j.id, name: j.name, pct: +j.pct || 0, type: j.type === "accumulate" ? "accumulate" : "spend",
      color: j.color || null, sort_order: i,
    })),
    income: state.income.map(i => ({
      id: i.id, date: i.date, source: i.source ?? null, amount: num(i.amount),
      earned_start: i.earnedStart || null, earned_end: i.earnedEnd || null,
    })),
    expenses: state.expenses.map(e => ({
      id: e.id, date: e.date, jar_id: e.jarId, amount: num(e.amount), note: e.note ?? null,
      paid_with: e.paidWith ?? null, card_name: e.cardName ?? null,
      kind: e.kind === "deposit" ? "deposit" : null, extra: !!e.extra,
    })),
  };
}

// Rows from the database (deleted rows already left out) -> app data.
// Jars come back by sort_order; income and expenses in the order they were created.
export function fromRows(rows) {
  const byOrder = (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0);
  return {
    v: 2,
    jars: [...rows.jars].sort(byOrder).map(r => ({
      id: r.id, name: r.name, pct: Number(r.pct), type: r.type, color: r.color,
    })),
    income: rows.income.map(r => ({
      id: r.id, date: r.date, source: r.source, amount: Number(r.amount),
      earnedStart: r.earned_start, earnedEnd: r.earned_end,
    })),
    expenses: rows.expenses.map(r => {
      const e = {
        id: r.id, date: r.date, jarId: r.jar_id, amount: Number(r.amount), note: r.note,
        paidWith: r.paid_with, cardName: r.card_name,
      };
      if (r.kind === "deposit") e.kind = "deposit";
      if (r.extra) e.extra = true;
      return e;
    }),
  };
}

// What to send so the database matches `next`, given it already matches `prev`.
// Per table: rows to add, rows that changed, and ids to mark deleted.
export function diff(prev, next) {
  const out = {};
  for (const t of TABLES) {
    const before = new Map((prev?.[t] || []).map(r => [r.id, JSON.stringify(r)]));
    const nowIds = new Set();
    const added = [], changed = [];
    for (const r of next[t]) {
      nowIds.add(r.id);
      if (!before.has(r.id)) added.push(r);
      else if (before.get(r.id) !== JSON.stringify(r)) changed.push(r);
    }
    const removed = [...before.keys()].filter(id => !nowIds.has(id));
    out[t] = { added, changed, removed };
  }
  return out;
}

export const isEmptyDiff = d => TABLES.every(t => !d[t].added.length && !d[t].changed.length && !d[t].removed.length);

// Totals shown before importing a browser's data into an account.
export function summarize(state) {
  const spent = state.expenses.filter(e => e.kind !== "deposit").reduce((s, e) => s + (+e.amount || 0), 0);
  const saved = state.expenses.filter(e => e.kind === "deposit").reduce((s, e) => s + (+e.amount || 0), 0);
  const income = state.income.reduce((s, i) => s + (+i.amount || 0), 0);
  return { jars: state.jars.length, incomeCount: state.income.length, expenseCount: state.expenses.length, income, spent, saved };
}
