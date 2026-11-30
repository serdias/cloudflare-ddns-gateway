import { isPublicIpv4 } from "../utils/ip.js";

/**
 * Hostname and IP validation for the DynDNS update request.
 */

/**
 * Normalize a hostname: trim, lowercase, and strip trailing dots.
 * Normalization happens before the exact allowlist comparison.
 */
export function normalizeHostname(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/\.+$/, "");
}

/**
 * Validate that a hostname is a syntactically valid FQDN.
 *
 * Rules:
 *   - Total length 1..253 characters.
 *   - Each label 1..63 characters.
 *   - Labels start and end with an alphanumeric character;
 *     hyphens are allowed only inside a label.
 */
export function isValidFqdn(hostname: string): boolean {
  const normalized = normalizeHostname(hostname);
  if (normalized.length === 0 || normalized.length > 253) return false;
  const labels = normalized.split(".");
  // A fully qualified domain name must have at least two labels
  // (a domain plus a TLD); a single label is not an FQDN.
  if (labels.length < 2) return false;
  for (const label of labels) {
    if (label.length === 0 || label.length > 63) return false;
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(label)) return false;
  }
  return true;
}

/**
 * Check whether a hostname is in the allowlist (after normalization).
 */
export function isAuthorizedHostname(hostname: string, allowlist: string[]): boolean {
  const normalized = normalizeHostname(hostname);
  return allowlist.includes(normalized);
}

/**
 * Validate that an IP address string is a valid public IPv4 address.
 */
export function isValidPublicIp(ip: string): boolean {
  return isPublicIpv4(ip);
}
