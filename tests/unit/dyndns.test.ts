import { describe, it, expect } from "vitest";
import { dyndnsResponse, parseDyndnsRequest } from "../../src/protocol/dyndns.js";

describe("dyndnsResponse", () => {
  it("returns 'good <ip>' with status 200", async () => {
    const res = dyndnsResponse({ kind: "good", ip: "203.0.113.10" });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("good 203.0.113.10\n");
  });

  it("returns 'nochg <ip>' with status 200", async () => {
    const res = dyndnsResponse({ kind: "nochg", ip: "203.0.113.10" });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("nochg 203.0.113.10\n");
  });

  it("returns 'badauth' with status 401", async () => {
    const res = dyndnsResponse({ kind: "badauth" });
    expect(res.status).toBe(401);
    expect(await res.text()).toBe("badauth\n");
  });

  it("returns 'nohost' with status 404", async () => {
    const res = dyndnsResponse({ kind: "nohost" });
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("nohost\n");
  });

  it("returns 'notfqdn' with status 400", async () => {
    const res = dyndnsResponse({ kind: "notfqdn" });
    expect(res.status).toBe(400);
    expect(await res.text()).toBe("notfqdn\n");
  });

  it("returns 'badagent' with status 400", async () => {
    const res = dyndnsResponse({ kind: "badagent" });
    expect(res.status).toBe(400);
    expect(await res.text()).toBe("badagent\n");
  });

  it("returns 'dnserr' with status 500", async () => {
    const res = dyndnsResponse({ kind: "dnserr" });
    expect(res.status).toBe(500);
    expect(await res.text()).toBe("dnserr\n");
  });

  it("returns '911' with status 503", async () => {
    const res = dyndnsResponse({ kind: "service_failure" });
    expect(res.status).toBe(503);
    expect(await res.text()).toBe("911\n");
  });

  it("uses text/plain content type", async () => {
    const res = dyndnsResponse({ kind: "good", ip: "203.0.113.10" });
    expect(res.headers.get("Content-Type")).toContain("text/plain");
  });
});

describe("parseDyndnsRequest", () => {
  it("parses hostname and myip parameters", () => {
    const req = new Request("https://ddns.example.com/nic/update?hostname=home.example.com&myip=203.0.113.10");
    const parsed = parseDyndnsRequest(req);
    expect(parsed.method).toBe("GET");
    expect(parsed.path).toBe("/nic/update");
    expect(parsed.hostname).toEqual(["home.example.com"]);
    expect(parsed.myip).toEqual(["203.0.113.10"]);
  });

  it("parses legacy system parameter", () => {
    const req = new Request("https://ddns.example.com/nic/update?system=custom&hostname=home.example.com&myip=203.0.113.10");
    const parsed = parseDyndnsRequest(req);
    expect(parsed.system).toEqual(["custom"]);
    expect(parsed.hostname).toEqual(["home.example.com"]);
  });
});
