import type { AppConfig, DnsRecord } from "../types.js";
import { dyndnsResponse, parseDyndnsRequest } from "../protocol/dyndns.js";
import { verifyCredentials } from "../security/authentication.js";
import { isAuthorizedHostname, isValidFqdn, normalizeHostname } from "../security/validation.js";
import type { RateLimiter } from "../security/rate-limiting.js";
import { DEFAULT_RATE_LIMITERS } from "../security/rate-limiting.js";
import { CloudflareDnsClient, mapApiErrorToResult } from "../services/cloudflare-dns.js";
import { isPublicIpv4 } from "../utils/ip.js";
import type { Logger } from "../utils/logger.js";

export interface RateLimiters {
  update: RateLimiter;
  auth: RateLimiter;
}

/**
 * GET /nic/update
 *
 * The production DDNS update handler. It:
 *   1. Validates the HTTP method and path.
 *   2. Enforces HTTPS when required.
 *   3. Authenticates the client (HTTP Basic).
 *   4. Validates the requested hostname against the allowlist.
 *   5. Detects and validates the public IP.
 *   6. Looks up the configured DNS record.
 *   7. Updates the record only if the IP changed (idempotent).
 *   8. Returns a DynDNS-compatible response.
 */
export async function handleUpdate(
  request: Request,
  config: AppConfig,
  logger: Logger,
  limiters?: RateLimiters,
): Promise<Response> {
  const startedAt = Date.now();
  const rateLimiters = limiters ?? DEFAULT_RATE_LIMITERS;

  // 1. Parse the request.
  const parsed = parseDyndnsRequest(request);

  // 2. Validate the HTTP method (only GET is supported).
  if (parsed.method !== "GET") {
    logger.info("ddns.validation.failed", { reason: "unsupported_method", method: parsed.method });
    return dyndnsResponse({ kind: "badagent" });
  }

  // 3. Validate the path.
  if (parsed.path !== "/nic/update") {
    return new Response("not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  // 4. HTTPS enforcement.
  if (config.requireHttps && new URL(request.url).protocol !== "https:") {
    logger.info("ddns.validation.failed", { reason: "http_only" });
    return dyndnsResponse({ kind: "service_failure" });
  }

  // 5. Rate limiting (per client IP).
  const clientIpHeader = request.headers.get("CF-Connecting-IP");
  const rateLimitKey = clientIpHeader ?? "unknown";
  if (!rateLimiters.update.allow(rateLimitKey)) {
    logger.info("ddns.rate_limited", { reason: "update_limit_exceeded" });
    return dyndnsResponse({ kind: "service_failure" });
  }

  // 6. Authentication.
  const authorization = request.headers.get("Authorization");
  if (!verifyCredentials(authorization, config.ddnsUsername, config.ddnsPassword)) {
    if (!rateLimiters.auth.allow(rateLimitKey)) {
      logger.info("ddns.rate_limited", { reason: "auth_limit_exceeded" });
      return dyndnsResponse({ kind: "service_failure" });
    }
    logger.info("ddns.auth.failed", { authScheme: authorization ? authorization.split(" ")[0] : null });
    return dyndnsResponse({ kind: "badauth" });
  }

  // 7. Hostname validation.
  const hostnames = parsed.hostname;
  if (hostnames.length === 0) {
    logger.info("ddns.validation.failed", { reason: "missing_hostname" });
    return dyndnsResponse({ kind: "nohost" });
  }
  if (hostnames.length > 1) {
    logger.info("ddns.validation.failed", { reason: "duplicate_hostname" });
    return dyndnsResponse({ kind: "nohost" });
  }
  const hostname = hostnames[0];
  if (!isValidFqdn(hostname)) {
    logger.info("ddns.validation.failed", { reason: "invalid_fqdn", hostname });
    return dyndnsResponse({ kind: "notfqdn" });
  }
  if (!isAuthorizedHostname(hostname, [config.ddnsHostname])) {
    logger.info("ddns.validation.failed", { reason: "unauthorized_hostname", hostname });
    return dyndnsResponse({ kind: "nohost" });
  }

  // 8. IP detection and validation.
  const myips = parsed.myip;
  let selectedIp: string | null = null;
  let ipReason: string = "ok";

  if (config.ipSource === "connecting-ip") {
    if (!clientIpHeader) {
      ipReason = "missing_connecting_ip";
    } else {
      selectedIp = clientIpHeader;
      if (myips.length > 1) {
        ipReason = "duplicate_myip";
      } else if (myips.length === 1 && myips[0] !== clientIpHeader) {
        ipReason = "ip_mismatch";
      }
    }
  } else {
    // query mode
    if (myips.length === 0) {
      ipReason = "missing_myip";
    } else if (myips.length > 1) {
      ipReason = "duplicate_myip";
    } else {
      selectedIp = myips[0];
    }
  }

  if (!selectedIp || ipReason !== "ok") {
    logger.info("ddns.validation.failed", { reason: ipReason, clientIp: clientIpHeader, myip: myips[0] ?? null });
    return dyndnsResponse({ kind: "service_failure" });
  }

  if (!isPublicIpv4(selectedIp)) {
    logger.info("ddns.validation.failed", { reason: "invalid_public_ip", ip: selectedIp });
    return dyndnsResponse({ kind: "service_failure" });
  }

  // 9. DNS record lookup.
  const client = new CloudflareDnsClient(config.cfApiToken);
  let record: DnsRecord;
  try {
    record = await client.getRecord(config.cfZoneId, config.cfRecordId);
  } catch (error) {
    const result = mapApiErrorToResult(error);
    logger.error("ddns.provider.error", { reason: "lookup_failed", result: result.kind });
    return dyndnsResponse(result);
  }

  // 10. Validate the record.
  if (record.type !== "A") {
    logger.info("ddns.validation.failed", { reason: "record_not_a" });
    return dyndnsResponse({ kind: "dnserr" });
  }
  if (normalizeHostname(record.name) !== normalizeHostname(config.ddnsHostname)) {
    logger.info("ddns.validation.failed", { reason: "record_name_mismatch" });
    return dyndnsResponse({ kind: "dnserr" });
  }
  if (record.id !== config.cfRecordId) {
    logger.info("ddns.validation.failed", { reason: "record_id_mismatch" });
    return dyndnsResponse({ kind: "dnserr" });
  }

  // 11. Idempotency check.
  if (record.content === selectedIp) {
    logger.info("ddns.unchanged", { ip: selectedIp, durationMs: Date.now() - startedAt });
    return dyndnsResponse({ kind: "nochg", ip: selectedIp });
  }

  // 12. DNS record update.
  try {
    await client.updateRecord(config.cfZoneId, config.cfRecordId, selectedIp);
  } catch (error) {
    const result = mapApiErrorToResult(error);
    logger.error("ddns.provider.error", { reason: "update_failed", result: result.kind });
    return dyndnsResponse(result);
  }

  logger.info("ddns.update", { ip: selectedIp, durationMs: Date.now() - startedAt });
  return dyndnsResponse({ kind: "good", ip: selectedIp });
}
