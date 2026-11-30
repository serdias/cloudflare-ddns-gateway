/**
 * Environment variables / secrets available to the Worker.
 *
 * All fields are optional at the type level; the config loader
 * (see config.ts) validates which ones are required for the active
 * mode (production vs diagnostic).
 */
export interface WorkerEnv {
  DDNS_HOSTNAME?: string;
  CF_ZONE_ID?: string;
  CF_RECORD_ID?: string;
  DDNS_USERNAME?: string;
  IP_SOURCE?: string;
  REQUIRE_HTTPS?: string;
  LOG_LEVEL?: string;
  APP_VERSION?: string;
  MODE?: string;
  // Secrets (stored via Cloudflare Workers Secrets)
  CF_API_TOKEN?: string;
  DDNS_PASSWORD?: string;
}

export type AppMode = "production" | "diagnostic";
export type IpSource = "connecting-ip" | "query";
export type LogLevel = "debug" | "info" | "warn" | "error";

/**
 * Fully validated application configuration.
 * The config loader guarantees that every field is present and
 * well-formed for the active mode.
 */
export interface AppConfig {
  mode: AppMode;
  ddnsHostname: string;
  cfZoneId: string;
  cfRecordId: string;
  ddnsUsername: string;
  ipSource: IpSource;
  requireHttps: boolean;
  logLevel: LogLevel;
  appVersion: string;
  cfApiToken: string;
  ddnsPassword: string;
}

/**
 * A Cloudflare DNS record as returned by the Cloudflare API.
 * Only the fields the gateway needs are modeled here.
 */
export interface DnsRecord {
  id: string;
  name: string;
  type: string;
  content: string;
  ttl: number;
  proxy_status: boolean;
  tags: string[];
  comments?: string;
}

/**
 * The result of a DynDNS update request, expressed as the
 * protocol-compatible response the client expects.
 */
export type DynDnsResult =
  | { kind: "good"; ip: string }
  | { kind: "nochg"; ip: string }
  | { kind: "badauth" }
  | { kind: "nohost" }
  | { kind: "notfqdn" }
  | { kind: "badagent" }
  | { kind: "dnserr" }
  | { kind: "service_failure" };

/**
 * Metadata about an incoming DynDNS request, used for diagnostics
 * and logging. Credential values (passwords, tokens) are normalized
 * and never stored in full.
 */
export interface DiagnosticMetadata {
  method: string;
  path: string;
  protocol: string;
  scheme: string;
  queryParamNames: string[];
  authPresent: boolean;
  authScheme: string | null;
  userAgent: string | null;
  clientIp: string | null;
}
