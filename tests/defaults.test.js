// New accounts get their jars from the database (supabase/migrations), while the app keeps
// DEFAULTS in src/calc.js for Reset jars. This test fails if the two ever drift apart.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { DEFAULTS } from "../src/calc.js";

const dir = new URL("../supabase/migrations/", import.meta.url);
const sql = readdirSync(dir).sort().map(f => readFileSync(new URL(f, dir), "utf8")).join("\n");
const fn = sql.slice(sql.lastIndexOf("create function public.handle_new_user"));
const rows = [...fn.matchAll(/\(new\.id,\s*'([^']+)',\s*'([^']+)',\s*([\d.]+),\s*'(\w+)',\s*'(#[0-9A-Fa-f]{6})',\s*\d+\)/g)]
  .map(m => ({ id: m[1], name: m[2], pct: Number(m[3]), type: m[4], color: m[5] }));

describe("default jars", () => {
  it("are the same in the database and the app", () => {
    expect(rows).toEqual(DEFAULTS);
  });
});
