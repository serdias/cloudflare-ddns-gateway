import type { AppConfig } from "../types.js";

/**
 * GET /health
 *
 * Returns a small JSON status object. It must not disclose configured
 * DNS hostnames, the current home IP, zone/record identifiers,
 * credentials, or API tokens, and it must not perform DNS API calls.
 */
export function handleHealth(config: AppConfig): Response {
  const body = JSON.stringify({
    status: "ok",
    version: config.appVersion,
  });
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
