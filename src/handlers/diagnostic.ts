import type { AppConfig, DiagnosticMetadata } from "../types.js";
import { dyndnsResponse } from "../protocol/dyndns.js";
import type { Logger } from "../utils/logger.js";

/**
 * Extract sanitized metadata about an incoming DynDNS request.
 *
 * Used by the diagnostic endpoint to identify the request format
 * without modifying any DNS records.
 */
export function extractDiagnosticMetadata(request: Request): DiagnosticMetadata {
  const url = new URL(request.url);
  const auth = request.headers.get("Authorization");
  return {
    method: request.method,
    path: url.pathname,
    protocol: url.protocol,
    scheme: url.protocol.replace(/:$/, ""),
    queryParamNames: [...url.searchParams.keys()],
    authPresent: auth !== null,
    authScheme: auth ? auth.split(" ")[0] : null,
    userAgent: request.headers.get("User-Agent"),
    clientIp: request.headers.get("CF-Connecting-IP"),
  };
}

/**
 * Diagnostic handler.
 *
 * Logs sanitized request metadata and returns a DynDNS-compatible
 * success response. It does not modify any DNS records and does not
 * require a Cloudflare DNS API token.
 *
 * The reported IP is the Cloudflare-provided connecting IP when
 * available, falling back to the myip query parameter.
 */
export async function handleDiagnostic(
  request: Request,
  config: AppConfig,
  logger: Logger,
): Promise<Response> {
  const metadata = extractDiagnosticMetadata(request);
  logger.info("ddns.diagnostic", {
    method: metadata.method,
    path: metadata.path,
    protocol: metadata.protocol,
    scheme: metadata.scheme,
    queryParamNames: metadata.queryParamNames,
    authPresent: metadata.authPresent,
    authScheme: metadata.authScheme,
    userAgent: metadata.userAgent,
    clientIp: metadata.clientIp,
  });

  const url = new URL(request.url);
  const myip = url.searchParams.get("myip");
  const clientIp = metadata.clientIp;
  const reportedIp = clientIp ?? myip ?? "";

  return dyndnsResponse({ kind: "good", ip: reportedIp });
}
