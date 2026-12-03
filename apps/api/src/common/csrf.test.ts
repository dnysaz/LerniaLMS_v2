import { describe, expect, it } from "vitest";

import { csrfTokensMatch, isCsrfToken } from "./csrf.js";

const TOKEN_A = "a".repeat(43);
const TOKEN_B = "b".repeat(43);

describe("CSRF double-submit token", () => {
  it("accepts a well-formed token", () => {
    expect(isCsrfToken(TOKEN_A)).toBe(true);
  });

  it("rejects malformed or missing tokens", () => {
    expect(isCsrfToken(undefined)).toBe(false);
    expect(isCsrfToken("short")).toBe(false);
    expect(isCsrfToken(`${"a".repeat(42)}!`)).toBe(false);
  });

  it("matches only when cookie and header are identical", () => {
    expect(csrfTokensMatch(TOKEN_A, TOKEN_A)).toBe(true);
    expect(csrfTokensMatch(TOKEN_A, TOKEN_B)).toBe(false);
    expect(csrfTokensMatch(TOKEN_A, undefined)).toBe(false);
    expect(csrfTokensMatch(undefined, TOKEN_A)).toBe(false);
  });
});
