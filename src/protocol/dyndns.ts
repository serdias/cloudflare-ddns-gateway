import type { DynDnsResult } from "../types.js";

/**
 * Build a DynDNS-compatible plain-text response.
 *
 * The classic DynDNS protocol returns one of these exact strings:
 *   good <ip>
 *   nochg <ip>
 *   badauth
 *   nohost
 *   notfqdn
 *   badagent
 *   dnserr
 *   911
 *
 * A trailing newline is included to match the conventional protocol.
 * The HTTP status code is chosen to be semantically appropriate, but
 * the exact status code and body format must be validated against the
 * physical router (see docs/compatibility-report.md).
 */
export function dyndnsResponse(result: DynDnsResult): Response {
  const headers = { "Content-Type": "text/plain; charset=utf-8" };
  switch (result.kind) {
    case "good":
      return new Response(`good ${result.ip}\n`, { status: 200, headers });
    case "nochg":
      return new Response(`nochg ${result.ip}\n`, { status: 200, headers });
    case "badauth":
      return new Response("badauth\n", { status: 401, headers });
    case "nohost":
      return new Response("nohost\n", { status: 404, headers });
    case "notfqdn":
      return new Response("notfqdn\n", { status: 400, headers });
    case "badagent":
      return new Response("badagent\n", { status: 400, headers });
    case "dnserr":
      return new Response("dnserr\n", { status: 500, headers });
    case "service_failure":
      return new Response("911\n", { status: 503, headers });
  }
}

/**
 * Parse a DynDNS update request.
 *
 * Supported request form (legacy DynDNS custom client):
 *   GET /nic/update?hostname=home.example.com&myip=203.0.113.10
 *   GET /nic/update?system=custom&hostname=home.example.com&myip=203.0.113.10
 *
 * All values of each parameter are captured so that duplicated or
 * ambiguous parameters can be detected.
 */
export interface DynDnsRequest {
  method: string;
  path: string;
  hostname: string[];
  myip: string[];
  system: string[];
  rawQuery: URLSearchParams;
}

export function parseDyndnsRequest(request: Request): DynDnsRequest {
  const url = new URL(request.url);
  const params = url.searchParams;
  return {
    method: request.method,
    path: url.pathname,
    hostname: params.getAll("hostname"),
    myip: params.getAll("myip"),
    system: params.getAll("system"),
    rawQuery: params,
  };
}
