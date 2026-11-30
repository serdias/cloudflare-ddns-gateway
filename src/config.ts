import type { AppConfig, WorkerEnv } from "./types.js";
import { resolveLogLevel } from "./utils/logger.js";

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

/**
 * Load and validate the application configuration from the Worker env.
 *
 * Production mode requires all fields; diagnostic mode only requires
 * the router username and password (it does not touch DNS records).
 */
export function loadConfig(env: WorkerEnv): AppConfig {
  const mode = env.MODE === "diagnostic" ? "diagnostic" : "production";
  const logLevel = resolveLogLevel(env.LOG_LEVEL);
  const appVersion = env.APP_VERSION ?? "1.0.0";

  let ipSource: "connecting-ip" | "query" = "connecting-ip";
  if (env.IP_SOURCE !== undefined) {
    if (env.IP_SOURCE === "query") ipSource = "query";
    else if (env.IP_SOURCE === "connecting-ip") ipSource = "connecting-ip";
    else throw new ConfigError(`Invalid IP_SOURCE: ${env.IP_SOURCE}`);
  }

  const requireHttps = env.REQUIRE_HTTPS !== undefined ? env.REQUIRE_HTTPS !== "false" : true;

  if (mode === "diagnostic") {
    const ddnsUsername = env.DDNS_USERNAME;
    const ddnsPassword = env.DDNS_PASSWORD;
    if (!ddnsUsername) throw new ConfigError("DDNS_USERNAME is required in diagnostic mode");
    if (!ddnsPassword) throw new ConfigError("DDNS_PASSWORD is required in diagnostic mode");
    return {
      mode,
      ddnsHostname: env.DDNS_HOSTNAME ?? "",
      cfZoneId: env.CF_ZONE_ID ?? "",
      cfRecordId: env.CF_RECORD_ID ?? "",
      ddnsUsername,
      ipSource,
      requireHttps,
      logLevel,
      appVersion,
      cfApiToken: env.CF_API_TOKEN ?? "",
      ddnsPassword,
    };
  }

  // Production mode
  const required: Array<[string, string | undefined]> = [
    ["DDNS_HOSTNAME", env.DDNS_HOSTNAME],
    ["CF_ZONE_ID", env.CF_ZONE_ID],
    ["CF_RECORD_ID", env.CF_RECORD_ID],
    ["DDNS_USERNAME", env.DDNS_USERNAME],
    ["DDNS_PASSWORD", env.DDNS_PASSWORD],
    ["CF_API_TOKEN", env.CF_API_TOKEN],
  ];
  for (const [name, value] of required) {
    if (!value) throw new ConfigError(`${name} is required in production mode`);
  }

  return {
    mode,
    ddnsHostname: env.DDNS_HOSTNAME!,
    cfZoneId: env.CF_ZONE_ID!,
    cfRecordId: env.CF_RECORD_ID!,
    ddnsUsername: env.DDNS_USERNAME!,
    ipSource,
    requireHttps,
    logLevel,
    appVersion,
    cfApiToken: env.CF_API_TOKEN!,
    ddnsPassword: env.DDNS_PASSWORD!,
  };
}
