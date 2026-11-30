import { describe, it, expect, vi, beforeEach } from "vitest";
import { exports } from "cloudflare:workers";
import { createExecutionContext } from "cloudflare:test";
import { fetchHandler } from "../../src/index.js";
import type { WorkerEnv, DnsRecord } from "../../src/types.js";

const productionEnv: WorkerEnv = {
  DDNS_HOSTNAME: "home.example.com",
  CF_ZONE_ID: "zone-123",
  CF_RECORD_ID: "record-123",
  DDNS_USERNAME: "router",
  DDNS_PASSWORD: "test-password",
  CF_API_TOKEN: "test-api-token",
  IP_SOURCE: "connecting-ip",
  REQUIRE_HTTPS: "true",
  LOG_LEVEL: "info",
  APP_VERSION: "1.0.0",
  MODE: "production",
};

const currentRecord: DnsRecord = {
  id: "record-123",
  name: "home.example.com",
  type: "A",
  content: "200.1.1.20",
  ttl: 3600,
  proxy_status: false,
  tags: [],
};

function mockCloudflareApi(current: DnsRecord, updated?: DnsRecord) {
  const fetchMock = vi.fn();
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const u = new URL(url);
    if (u.pathname.includes("/dns_records/")) {
      if (init?.method === "PATCH") {
        return new Response(
          JSON.stringify({ success: true, errors: [], messages: [], result: updated ?? current }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ success: true, errors: [], messages: [], result: current }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function updateRequest(url: string, clientIp: string, auth?: string): Request {
  const headers: Record<string, string> = { "CF-Connecting-IP": clientIp };
  if (auth) headers["Authorization"] = auth;
  return new Request(url, { headers });
}

const auth = "Basic " + btoa("router:test-password");

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

describe("Worker request routing", () => {
  it("returns 404 for unknown paths", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(new Request("https://ddns.example.com/unknown"), productionEnv, ctx);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("not found\n");
  });

  it("returns health endpoint with status and version", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(new Request("https://ddns.example.com/health"), productionEnv, ctx);
    expect(response.status).toBe(200);
    const body = JSON.parse(await response.text());
    expect(body.status).toBe("ok");
    expect(body.version).toBe("1.0.0");
  });

  it("rejects non-GET methods on /nic/update", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(
      new Request("https://ddns.example.com/nic/update?hostname=home.example.com", { method: "POST", headers: { Authorization: auth } }),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(400);
    expect(await response.text()).toBe("badagent\n");
  });
});

describe("Authentication enforcement", () => {
  it("returns badauth for missing credentials", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.1"),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(401);
    expect(await response.text()).toBe("badauth\n");
  });

  it("returns badauth for wrong password", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.2", "Basic " + btoa("router:wrong")),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(401);
    expect(await response.text()).toBe("badauth\n");
  });

  it("returns badauth for wrong username", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.3", "Basic " + btoa("wrong:test-password")),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(401);
    expect(await response.text()).toBe("badauth\n");
  });
});

describe("HTTPS enforcement", () => {
  it("rejects HTTP production requests", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(
      updateRequest("http://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.4", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("911\n");
  });

  it("accepts HTTPS production requests", async () => {
    const ctx = createExecutionContext();
    const fetchMock = mockCloudflareApi(currentRecord, { ...currentRecord, content: "200.1.1.4" });
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.4", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("good 200.1.1.4\n");
    expect(fetchMock).toHaveBeenCalled();
  });
});

describe("DNS record lookup and update", () => {
  it("updates the DNS record when the IP changed", async () => {
    const ctx = createExecutionContext();
    const fetchMock = mockCloudflareApi(currentRecord, { ...currentRecord, content: "200.1.1.10" });
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.10", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("good 200.1.1.10\n");
    expect(fetchMock).toHaveBeenCalled();
  });

  it("returns nochg when the IP is unchanged", async () => {
    const ctx = createExecutionContext();
    const fetchMock = mockCloudflareApi({ ...currentRecord, content: "200.1.1.10" });
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.10", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("nochg 200.1.1.10\n");
  });

  it("rejects when the record name does not match the configured hostname", async () => {
    const ctx = createExecutionContext();
    mockCloudflareApi({ ...currentRecord, name: "other.example.com" });
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.11", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(500);
    expect(await response.text()).toBe("dnserr\n");
  });

  it("rejects when the record is not an A record", async () => {
    const ctx = createExecutionContext();
    mockCloudflareApi({ ...currentRecord, type: "CNAME" });
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.12", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(500);
    expect(await response.text()).toBe("dnserr\n");
  });
});

describe("Hostname validation", () => {
  it("returns nohost when hostname is missing", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update", "200.1.1.13", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("nohost\n");
  });

  it("returns nohost for unauthorized hostname", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=other.example.com", "200.1.1.14", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("nohost\n");
  });

  it("returns notfqdn for invalid hostname", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=not-a-fqdn", "200.1.1.15", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(400);
    expect(await response.text()).toBe("notfqdn\n");
  });
});

describe("IP validation", () => {
  it("rejects private IPs", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "192.168.1.1", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("911\n");
  });

  it("rejects invalid IPs", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "not-an-ip", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("911\n");
  });

  it("rejects IP mismatch between connecting IP and myip", async () => {
    const ctx = createExecutionContext();
    const response = await fetchHandler(
      new Request("https://ddns.example.com/nic/update?hostname=home.example.com&myip=200.1.1.99", {
        headers: { "CF-Connecting-IP": "200.1.1.16", Authorization: auth },
      }),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("911\n");
  });
});

describe("API error handling", () => {
  it("returns dnserr when the record is missing (404)", async () => {
    const ctx = createExecutionContext();
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ success: false, errors: [{ code: 1000, message: "Record not found" }], messages: [] }),
          { status: 404, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.17", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(500);
    expect(await response.text()).toBe("dnserr\n");
  });

  it("returns 911 when the API is rate limited (429)", async () => {
    const ctx = createExecutionContext();
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ success: false, errors: [{ code: 1000, message: "Rate limited" }], messages: [] }),
          { status: 429, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.18", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("911\n");
  });

  it("returns 911 when the API times out", async () => {
    const ctx = createExecutionContext();
    const fetchMock = vi.fn(() => Promise.reject(new Error("timeout")));
    vi.stubGlobal("fetch", fetchMock);
    const response = await fetchHandler(
      updateRequest("https://ddns.example.com/nic/update?hostname=home.example.com", "200.1.1.19", auth),
      productionEnv,
      ctx,
    );
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("911\n");
  });
});

describe("Wiring (exports.default.fetch)", () => {
  it("health endpoint works through the worker default export", async () => {
    const response = await exports.default.fetch("https://ddns.example.com/health");
    expect(response.status).toBe(200);
    const body = JSON.parse(await response.text());
    expect(body.status).toBe("ok");
  });

  it("unknown path returns 404 through the worker default export", async () => {
    const response = await exports.default.fetch("https://ddns.example.com/unknown");
    expect(response.status).toBe(404);
  });
});
