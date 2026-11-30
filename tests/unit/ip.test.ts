import { describe, it, expect } from "vitest";
import {
  parseIpv4,
  isIpv4,
  isPublicIpv4,
  isPrivateIp,
  isLoopback,
  isLinkLocal,
  isMulticast,
  isReserved,
  isDocumentationIp,
  isCgnat,
} from "../../src/utils/ip.js";

describe("parseIpv4", () => {
  it("parses valid IPv4 addresses into octets", () => {
    expect(parseIpv4("192.168.1.1")).toEqual([192, 168, 1, 1]);
    expect(parseIpv4("203.0.113.10")).toEqual([203, 0, 113, 10]);
  });

  it("rejects invalid IPv4 addresses", () => {
    expect(parseIpv4("192.168.1")).toBeNull();
    expect(parseIpv4("192.168.1.1.1")).toBeNull();
    expect(parseIpv4("256.1.1.1")).toBeNull();
    expect(parseIpv4("01.1.1.1")).toBeNull();
    expect(parseIpv4("1.1.1.a")).toBeNull();
    expect(parseIpv4("")).toBeNull();
    expect(parseIpv4("1.1.1.1 ")).toBeNull();
  });
});

describe("isIpv4", () => {
  it("returns true for valid IPv4", () => {
    expect(isIpv4("192.168.1.1")).toBe(true);
  });
  it("returns false for invalid IPv4", () => {
    expect(isIpv4("not-an-ip")).toBe(false);
    expect(isIpv4("1.2.3")).toBe(false);
  });
});

describe("isPublicIpv4", () => {
  it("accepts globally routable public IPv4 addresses", () => {
    expect(isPublicIpv4("8.8.8.8")).toBe(true);
    expect(isPublicIpv4("1.1.1.1")).toBe(true);
    expect(isPublicIpv4("9.9.9.9")).toBe(true);
  });

  it("rejects private addresses", () => {
    expect(isPublicIpv4("10.0.0.1")).toBe(false);
    expect(isPublicIpv4("172.16.0.1")).toBe(false);
    expect(isPublicIpv4("172.31.255.255")).toBe(false);
    expect(isPublicIpv4("192.168.1.1")).toBe(false);
  });

  it("rejects loopback addresses", () => {
    expect(isPublicIpv4("127.0.0.1")).toBe(false);
  });

  it("rejects link-local addresses", () => {
    expect(isPublicIpv4("169.254.0.1")).toBe(false);
  });

  it("rejects multicast addresses", () => {
    expect(isPublicIpv4("224.0.0.1")).toBe(false);
  });

  it("rejects reserved addresses", () => {
    expect(isPublicIpv4("0.0.0.0")).toBe(false);
    expect(isPublicIpv4("240.0.0.1")).toBe(false);
    expect(isPublicIpv4("255.255.255.255")).toBe(false);
  });

  it("rejects documentation addresses", () => {
    expect(isPublicIpv4("192.0.2.1")).toBe(false);
    expect(isPublicIpv4("198.51.100.1")).toBe(false);
    expect(isPublicIpv4("203.0.113.1")).toBe(false);
  });

  it("rejects CGNAT addresses", () => {
    expect(isPublicIpv4("100.64.0.1")).toBe(false);
    expect(isPublicIpv4("100.127.255.255")).toBe(false);
  });

  it("rejects invalid addresses", () => {
    expect(isPublicIpv4("not-an-ip")).toBe(false);
  });
});

describe("individual classifiers", () => {
  it("isPrivateIp", () => {
    expect(isPrivateIp("10.0.0.1")).toBe(true);
    expect(isPrivateIp("172.16.0.1")).toBe(true);
    expect(isPrivateIp("192.168.1.1")).toBe(true);
    expect(isPrivateIp("8.8.8.8")).toBe(false);
  });
  it("isLoopback", () => {
    expect(isLoopback("127.0.0.1")).toBe(true);
    expect(isLoopback("8.8.8.8")).toBe(false);
  });
  it("isLinkLocal", () => {
    expect(isLinkLocal("169.254.0.1")).toBe(true);
    expect(isLinkLocal("8.8.8.8")).toBe(false);
  });
  it("isMulticast", () => {
    expect(isMulticast("224.0.0.1")).toBe(true);
    expect(isMulticast("8.8.8.8")).toBe(false);
  });
  it("isReserved", () => {
    expect(isReserved("0.0.0.0")).toBe(true);
    expect(isReserved("240.0.0.1")).toBe(true);
    expect(isReserved("8.8.8.8")).toBe(false);
  });
  it("isDocumentationIp", () => {
    expect(isDocumentationIp("192.0.2.1")).toBe(true);
    expect(isDocumentationIp("8.8.8.8")).toBe(false);
  });
  it("isCgnat", () => {
    expect(isCgnat("100.64.0.1")).toBe(true);
    expect(isCgnat("8.8.8.8")).toBe(false);
  });
});
