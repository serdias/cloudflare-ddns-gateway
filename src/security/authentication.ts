/**
 * HTTP Basic Authentication parsing and validation.
 */

export interface BasicAuth {
  username: string;
  password: string;
}

/**
 * Parse an "Authorization: Basic <base64>" header.
 *
 * Returns null if the header is missing or malformed. The base64 payload
 * must decode to "username:password" (at least one colon).
 */
export function parseBasicAuth(authorization: string | null | undefined): BasicAuth | null {
  if (authorization === null || authorization === undefined) return null;
  const trimmed = authorization.trim();
  if (!trimmed.startsWith("Basic ")) return null;
  const b64 = trimmed.slice("Basic ".length).trim();
  if (b64.length === 0) return null;
  let decoded: string;
  try {
    decoded = atob(b64);
  } catch {
    return null;
  }
  const idx = decoded.indexOf(":");
  if (idx === -1) return null;
  return { username: decoded.slice(0, idx), password: decoded.slice(idx + 1) };
}

/**
 * Timing-safe comparison to avoid timing attacks.
 */
export function compareCredentials(provided: string, expected: string): boolean {
  if (provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < provided.length; i++) {
    diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verify that the provided Basic auth credentials match the expected
 * username and password.
 */
export function verifyCredentials(
  authorization: string | null | undefined,
  expectedUsername: string,
  expectedPassword: string,
): boolean {
  const parsed = parseBasicAuth(authorization);
  if (!parsed) return false;
  return (
    compareCredentials(parsed.username, expectedUsername) &&
    compareCredentials(parsed.password, expectedPassword)
  );
}
