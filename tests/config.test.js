// Keeps the working name in sync: src/config.js is the source, and index.html's
// <title> and <h1> must match it (they are shown before the scripts load).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { APP_NAME, APP_SLUG } from "../src/config.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

describe("app name", () => {
  it("matches the page title and header", () => {
    expect(html).toContain(`<title>${APP_NAME}</title>`);
    expect(html).toContain(`<h1>${APP_NAME}</h1>`);
  });
  it("has a file-safe short form for backup names", () => {
    expect(APP_SLUG).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});
