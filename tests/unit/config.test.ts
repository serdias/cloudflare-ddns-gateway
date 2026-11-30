import { describe, it, expect } from "vitest";
import { loadConfig, ConfigError } from "../../src/config.js";
import type { WorkerEnv } from "../../src/types.js";

const productionEnv: WorkerEnv = {
  DDNS_HOSTNAME: "home.example.com",
  CF_ZONE_ID: "zone-123",
  CF_RECORD_ID: "record-123",
  DDNS_USERNAME: "router",
  DDNS_PASSWORD: "password",
  CF_API_TOKEN: "token-123",
  IP_SOURCE: "connecting-ip",
  REQUIRE_HTTPS: "true",
  LOG_LEVEL: "info",
  APP_VERSION: "1.0.0",
  MODE: "production",
};

describe("loadConfig (production)", () => {
  it("loads a valid production config", () => {
    const config = loadConfig(productionEnv);
    expect(config.mode).toBe("production");
    expect(config.ddnsHostname).toBe("home.example.com");
    expect(config.cfZoneId).toBe("zone-123");
    expect(config.cfRecordId).toBe("record-123");
    expect(config.ddnsUsername).toBe("router");
    expect(config.ipSource).toBe("connecting-ip");
    expect(config.requireHttps).toBe(true);
    expect(config.logLevel).toBe("info");
    expect(config.appVersion).toBe("1.0.0");
  });

  it("requires all production fields", () => {
    for (const key of ["DDNS_HOSTNAME", "CF_ZONE_ID", "CF_RECORD_ID", "DDNS_USERNAME", "DDNS_PASSWORD", "CF_API_TOKEN"]) {
      const env = { ...productionEnv, [key]: undefined };
      expect(() => loadConfig(env)).toThrow(ConfigError);
    }
  });

  it("defaults IP_SOURCE to connecting-ip", () => {
    const env = { ...productionEnv, IP_SOURCE: undefined };
    const config = loadConfig(env);
    expect(config.ipSource).toBe("connecting-ip");
  });

  it("supports query IP source", () => {
    const env = { ...productionEnv, IP_SOURCE: "query" };
    const config = loadConfig(env);
    expect(config.ipSource).toBe("query");
  });

  it("rejects invalid IP_SOURCE", () => {
    const env = { ...productionEnv, IP_SOURCE: "invalid" };
    expect(() => loadConfig(env)).toThrow(ConfigError);
  });

  it("defaults REQUIRE_HTTPS to true", () => {
    const env = { ...productionEnv, REQUIRE_HTTPS: undefined };
    const config = loadConfig(env);
    expect(config.requireHttps).toBe(true);
  });

  it("respects REQUIRE_HTTPS=false", () => {
    const env = { ...productionEnv, REQUIRE_HTTPS: "false" };
    const config = loadConfig(env);
    expect(config.requireHttps).toBe(false);
  });

  it("defaults APP_VERSION to 1.0.0", () => {
    const env = { ...productionEnv, APP_VERSION: undefined };
    const config = loadConfig(env);
    expect(config.appVersion).toBe("1.0.0");
  });
});

describe("loadConfig (diagnostic)", () => {
  it("loads a valid diagnostic config", () => {
    const env: WorkerEnv = {
      DDNS_USERNAME: "diagnostic",
      DDNS_PASSWORD: "test-secret",
      MODE: "diagnostic",
    };
    const config = loadConfig(env);
    expect(config.mode).toBe("diagnostic");
    expect(config.ddnsUsername).toBe("diagnostic");
    expect(config.ddnsPassword).toBe("test-secret");
  });

  it("requires username and password in diagnostic mode", () => {
    const env: WorkerEnv = { MODE: "diagnostic", DDNS_USERNAME: "diagnostic" };
    expect(() => loadConfig(env)).toThrow(ConfigError);
  });

  it("does not require DNS fields in diagnostic mode", () => {
    const env: WorkerEnv = {
      MODE: "diagnostic",
      DDNS_USERNAME: "diagnostic",
      DDNS_PASSWORD: "test-secret",
    };
    const config = loadConfig(env);
    expect(config.cfZoneId).toBe("");
    expect(config.cfRecordId).toBe("");
    expect(config.cfApiToken).toBe("");
  });
});
