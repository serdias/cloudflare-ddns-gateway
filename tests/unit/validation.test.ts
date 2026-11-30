import { describe, it, expect } from "vitest";
import { normalizeHostname, isValidFqdn, isAuthorizedHostname, isValidPublicIp } from "../../src/security/validation.js";

describe("normalizeHostname", () => {
  it("lowercases and strips trailing dots", () => {
    expect(normalizeHostname("Home.Example.COM.")).toBe("home.example.com");
    expect(normalizeHostname("  HOME.EXAMPLE.COM  ")).toBe("home.example.com");
  });
});

describe("isValidFqdn", () => {
  it("accepts valid FQDNs", () => {
    expect(isValidFqdn("home.example.com")).toBe(true);
    expect(isValidFqdn("a.b.c")).toBe(true);
    expect(isValidFqdn("sub-domain.example.com")).toBe(true);
  });
  it("rejects invalid FQDNs", () => {
    expect(isValidFqdn("")).toBe(false);
    expect(isValidFqdn("a..b")).toBe(false);
    expect(isValidFqdn("-a.example.com")).toBe(false);
    expect(isValidFqdn("a-.example.com")).toBe(false);
    expect(isValidFqdn("a.example..com")).toBe(false);
    expect(isValidFqdn("a" + "b".repeat(64) + ".com")).toBe(false); // label too long
  });
});

describe("isAuthorizedHostname", () => {
  it("checks the allowlist (normalized)", () => {
    expect(isAuthorizedHostname("Home.Example.COM.", ["home.example.com"])).toBe(true);
    expect(isAuthorizedHostname("other.example.com", ["home.example.com"])).toBe(false);
  });
});

describe("isValidPublicIp", () => {
  it("accepts public IPv4", () => {
    expect(isValidPublicIp("8.8.8.8")).toBe(true);
  });
  it("rejects private/invalid", () => {
    expect(isValidPublicIp("192.168.1.1")).toBe(false);
    expect(isValidPublicIp("not-an-ip")).toBe(false);
  });
});
