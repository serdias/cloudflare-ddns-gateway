/**
 * IPv4 validation and public-IP classification.
 *
 * The gateway only updates A records with globally routable IPv4
 * addresses, so it must reject private, loopback, link-local,
 * multicast, reserved, documentation, and CGNAT addresses.
 */

/** Parse an IPv4 string into four octets, or null if invalid. */
export function parseIpv4(ip: string): number[] | null {
  if (typeof ip !== "string") return null;
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (part.length === 0 || part.length > 3) return null;
    if (!/^\d+$/.test(part)) return null;
    // Reject leading zeros (e.g. "01") to avoid ambiguity.
    if (part.length > 1 && part[0] === "0") return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    octets.push(n);
  }
  return octets;
}

export function isIpv4(ip: string): boolean {
  return parseIpv4(ip) !== null;
}

/** Returns true if the IPv4 address falls within the given CIDR range. */
function inCidr(octets: number[], cidr: string): boolean {
  const [baseStr, prefixStr] = cidr.split("/");
  const prefix = Number(prefixStr);
  const baseOctets = baseStr.split(".").map(Number);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return false;
  if (baseOctets.length !== 4 || baseOctets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const toInt = (o: number[]) => (o[0] << 24) | (o[1] << 16) | (o[2] << 8) | o[3];
  const ipInt = toInt(octets);
  const baseInt = toInt(baseOctets);
  const mask = prefix === 0 ? 0 : 0xffffffff << (32 - prefix);
  return (ipInt & mask) === (baseInt & mask);
}

export function isLoopback(ip: string): boolean {
  const o = parseIpv4(ip);
  if (!o) return false;
  return inCidr(o, "127.0.0.0/8");
}

export function isPrivateIp(ip: string): boolean {
  const o = parseIpv4(ip);
  if (!o) return false;
  return (
    inCidr(o, "10.0.0.0/8") ||
    inCidr(o, "172.16.0.0/12") ||
    inCidr(o, "192.168.0.0/16")
  );
}

export function isLinkLocal(ip: string): boolean {
  const o = parseIpv4(ip);
  if (!o) return false;
  return inCidr(o, "169.254.0.0/16");
}

export function isMulticast(ip: string): boolean {
  const o = parseIpv4(ip);
  if (!o) return false;
  return inCidr(o, "224.0.0.0/4");
}

export function isReserved(ip: string): boolean {
  const o = parseIpv4(ip);
  if (!o) return false;
  return (
    inCidr(o, "0.0.0.0/8") ||
    inCidr(o, "192.0.0.0/24") ||
    inCidr(o, "198.18.0.0/15") ||
    inCidr(o, "240.0.0.0/4") ||
    inCidr(o, "255.255.255.255/32")
  );
}

export function isDocumentationIp(ip: string): boolean {
  const o = parseIpv4(ip);
  if (!o) return false;
  return (
    inCidr(o, "192.0.2.0/24") ||
    inCidr(o, "198.51.100.0/24") ||
    inCidr(o, "203.0.113.0/24")
  );
}

export function isCgnat(ip: string): boolean {
  const o = parseIpv4(ip);
  if (!o) return false;
  return inCidr(o, "100.64.0.0/10");
}

/**
 * Returns true if the address is a globally routable public IPv4 address.
 * Rejects everything that is not a valid public IPv4 address.
 */
export function isPublicIpv4(ip: string): boolean {
  const o = parseIpv4(ip);
  if (!o) return false;
  if (isLoopback(ip) || isPrivateIp(ip) || isLinkLocal(ip) || isMulticast(ip)) return false;
  if (isReserved(ip) || isDocumentationIp(ip) || isCgnat(ip)) return false;
  return true;
}
