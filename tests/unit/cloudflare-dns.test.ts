import { describe, it, expect, vi, beforeEach } from "vitest";
import { CloudflareDnsClient, CloudflareApiError, mapApiErrorToResult } from "../../src/services/cloudflare-dns.js";
import type { DnsRecord } from "../../src/types.js";

const record: DnsRecord = {
  id: "record-123",
  name: "home.example.com",
  type: "A",
  content: "203.0.113.10",
  ttl: 3600,
  proxy_status: false,
  tags: [],
};

function mockFetchResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("CloudflareDnsClient", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("fetches a DNS record", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(mockFetchResponse(200, { success: true, errors: [], messages: [], result: record })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = new CloudflareDnsClient("token-123");
    const result = await client.getRecord("zone-123", "record-123");
    expect(result).toEqual(record);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.cloudflare.com/client/v4/zones/zone-123/dns_records/record-123",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer token-123" }),
      }),
    );
  });

  it("updates a DNS record", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(mockFetchResponse(200, { success: true, errors: [], messages: [], result: record })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = new CloudflareDnsClient("token-123");
    const result = await client.updateRecord("zone-123", "record-123", "203.0.113.10");
    expect(result).toEqual(record);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.cloudflare.com/client/v4/zones/zone-123/dns_records/record-123",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ content: "203.0.113.10" }),
        headers: expect.objectContaining({ "Content-Type": "application/json" }),
      }),
    );
  });

  it("throws CloudflareApiError on lookup failure (404)", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        mockFetchResponse(404, { success: false, errors: [{ code: 1000, message: "Record not found" }], messages: [] }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = new CloudflareDnsClient("token-123");
    await expect(client.getRecord("zone-123", "record-123")).rejects.toThrow(CloudflareApiError);
  });

  it("throws CloudflareApiError on malformed JSON", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response("not json", { status: 200 })));
    vi.stubGlobal("fetch", fetchMock);
    const client = new CloudflareDnsClient("token-123");
    await expect(client.getRecord("zone-123", "record-123")).rejects.toThrow(CloudflareApiError);
  });

  it("maps API errors to DynDNS results", () => {
    expect(mapApiErrorToResult(new CloudflareApiError(401, "auth", undefined))).toEqual({ kind: "dnserr" });
    expect(mapApiErrorToResult(new CloudflareApiError(403, "permission", undefined))).toEqual({ kind: "dnserr" });
    expect(mapApiErrorToResult(new CloudflareApiError(404, "not found", undefined))).toEqual({ kind: "dnserr" });
    expect(mapApiErrorToResult(new CloudflareApiError(429, "rate limited", undefined))).toEqual({ kind: "service_failure" });
    expect(mapApiErrorToResult(new CloudflareApiError(500, "server error", undefined))).toEqual({ kind: "service_failure" });
    expect(mapApiErrorToResult(new Error("network"))).toEqual({ kind: "service_failure" });
  });
});
