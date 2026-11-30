import { describe, it, expect } from "vitest";
import { parseBasicAuth, compareCredentials, verifyCredentials } from "../../src/security/authentication.js";

describe("parseBasicAuth", () => {
  it("parses a valid Basic auth header", () => {
    const result = parseBasicAuth("Basic " + btoa("router:password"));
    expect(result).toEqual({ username: "router", password: "password" });
  });

  it("returns null for missing header", () => {
    expect(parseBasicAuth(null)).toBeNull();
    expect(parseBasicAuth(undefined)).toBeNull();
  });

  it("returns null for non-Basic scheme", () => {
    expect(parseBasicAuth("Bearer token123")).toBeNull();
  });

  it("returns null for malformed base64", () => {
    expect(parseBasicAuth("Basic !!!")).toBeNull();
  });

  it("returns null when decoded value has no colon", () => {
    expect(parseBasicAuth("Basic " + btoa("nocolon"))).toBeNull();
  });

  it("handles empty password", () => {
    const result = parseBasicAuth("Basic " + btoa("router:"));
    expect(result).toEqual({ username: "router", password: "" });
  });
});

describe("compareCredentials", () => {
  it("compares equal strings", () => {
    expect(compareCredentials("abc", "abc")).toBe(true);
  });
  it("compares different strings", () => {
    expect(compareCredentials("abc", "abd")).toBe(false);
  });
  it("compares different lengths", () => {
    expect(compareCredentials("abc", "abcd")).toBe(false);
  });
});

describe("verifyCredentials", () => {
  it("verifies correct credentials", () => {
    expect(verifyCredentials("Basic " + btoa("router:password"), "router", "password")).toBe(true);
  });
  it("rejects wrong password", () => {
    expect(verifyCredentials("Basic " + btoa("router:wrong"), "router", "password")).toBe(false);
  });
  it("rejects wrong username", () => {
    expect(verifyCredentials("Basic " + btoa("wrong:password"), "router", "password")).toBe(false);
  });
  it("rejects missing auth", () => {
    expect(verifyCredentials(null, "router", "password")).toBe(false);
  });
});
