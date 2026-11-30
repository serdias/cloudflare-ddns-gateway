import { describe, it, expect } from "vitest";

/**
 * Live end-to-end tests.
 *
 * These tests run against a real deployed Cloudflare Worker, a real
 * Cloudflare-managed test DNS record, and a real scoped Cloudflare API
 * token. They are gated behind the `E2E_BASE_URL` environment variable so
 * that the default `npm test` run stays green when no Worker is deployed.
 *
 * To run against a live deployment, set the environment variables and run:
 *
 *   E2E_BASE_URL=https://ddns.example.com \
 *   E2E_USERNAME=router \
 *   E2E_PASSWORD=<dedicated password> \
 *   E2E_HOSTNAME=home.example.com \
 *   npm test
 *
 * Note: the router-driven scenarios (WAN IP change, periodic updates,
 * reconnect) depend on real network conditions and are recorded in
 * docs/compatibility-report.md rather than asserted here.
 */

const BASE_URL = process.env.E2E_BASE_URL;
const USERNAME = process.env.E2E_USERNAME;
const PASSWORD = process.env.E2E_PASSWORD;
const HOSTNAME = process.env.E2E_HOSTNAME;

function request(path: string, headers?: Record<string, string>): Promise<Response> {
  return fetch(`${BASE_URL}${path}`, { headers });
}

describe.skipIf(
  !BASE_URL,
  "Live end-to-end (gated on E2E_BASE_URL)",
  () => {
    it("health endpoint returns ok", async () => {
      const res = await request("/health");
      expect(res.status).toBe(200);
      const body = JSON.parse(await res.text());
      expect(body.status).toBe("ok");
      expect(typeof body.version).toBe("string");
    });

    it("valid update returns good or nochg", async () => {
      const res = await request(
        `/nic/update?hostname=${encodeURIComponent(HOSTNAME)}`,
        { Authorization: `Basic ${btoa(`${USERNAME}:${PASSWORD}`)}`, "CF-Connecting-IP": "8.8.8.8" },
      );
      const text = (await res.text()).trim();
      expect(res.status).toBe(200);
      expect(text).toMatch(/^(good|nochg) /);
    });

    it("invalid credentials return badauth", async () => {
      const res = await request(
        `/nic/update?hostname=${encodeURIComponent(HOSTNAME)}`,
        { Authorization: `Basic ${btoa("router:wrong-password")}` },
      );
      expect(res.status).toBe(401);
      expect((await res.text()).trim()).toBe("badauth");
    });

    it("unauthorized hostname returns nohost", async () => {
      const res = await request(`/nic/update?hostname=other.example.com`);
      expect(res.status).toBe(404);
      expect((await res.text()).trim()).toBe("nohost");
    });

    it("invalid IP is rejected", async () => {
      const res = await request(
        `/nic/update?hostname=${encodeURIComponent(HOSTNAME)}&myip=not-an-ip`,
        { "CF-Connecting-IP": "8.8.8.8" },
      );
      expect(res.status).toBe(503);
      expect((await res.text()).trim()).toBe("911");
    });

    it("private IP is rejected", async () => {
      const res = await request(
        `/nic/update?hostname=${encodeURIComponent(HOSTNAME)}&myip=192.168.1.1`,
        { "CF-Connecting-IP": "8.8.8.8" },
      );
      expect(res.status).toBe(503);
      expect((await res.text()).trim()).toBe("911");
    });

    it("production update is a controlled response (good/nochg or 911)", async () => {
      const res = await request(
        `/nic/update?hostname=${encodeURIComponent(HOSTNAME)}`,
        { Authorization: `Basic ${btoa(`${USERNAME}:${PASSWORD}`)}`, "CF-Connecting-IP": "8.8.8.8" },
      );
      const text = (await res.text()).trim();
      const isSuccess = res.status === 200 && text.match(/^(good|nochg) /) !== null;
      const isControlledFailure = res.status === 503 && text === "911";
      expect(isSuccess || isControlledFailure).toBe(true);
    });
  },
);
