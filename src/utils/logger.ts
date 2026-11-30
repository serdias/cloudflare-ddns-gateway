import type { LogLevel } from "../types.js";

/**
 * Resolve a log level from the environment, defaulting to "info" for
 * missing or unrecognized values.
 */
export function resolveLogLevel(level: string | undefined): LogLevel {
  if (level === "debug" || level === "info" || level === "warn" || level === "error") return level;
  return "info";
}

export interface Logger {
  debug: (event: string, meta?: Record<string, unknown>) => void;
  info: (event: string, meta?: Record<string, unknown>) => void;
  warn: (event: string, meta?: Record<string, unknown>) => void;
  error: (event: string, meta?: Record<string, unknown>) => void;
}

/**
 * Create a structured JSON logger.
 *
 * Log entries are emitted as single-line JSON objects of the form:
 *   { "timestamp": "...", "level": "...", "event": "...", ...meta }
 *
 * The level filter controls which events are emitted.
 */
export function createLogger(level: LogLevel): Logger {
  const enabled: Record<LogLevel, boolean> = {
    debug: level === "debug",
    info: level === "debug" || level === "info",
    warn: level === "debug" || level === "info" || level === "warn",
    error: true,
  };

  function log(level: LogLevel, event: string, meta?: Record<string, unknown>): void {
    if (!enabled[level]) return;
    const entry: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      event,
    };
    if (meta) Object.assign(entry, meta);
    try {
      console.log(JSON.stringify(entry));
    } catch {
      console.log(JSON.stringify({ timestamp: new Date().toISOString(), level, event, meta }));
    }
  }

  return {
    debug: (event, meta) => log("debug", event, meta),
    info: (event, meta) => log("info", event, meta),
    warn: (event, meta) => log("warn", event, meta),
    error: (event, meta) => log("error", event, meta),
  };
}

/**
 * Wrap a logger so that every log entry carries the given request ID,
 * enabling correlation of log lines for a single request.
 */
export function createRequestLogger(baseLogger: Logger, requestId: string): Logger {
  return {
    debug: (event, meta) => baseLogger.debug(event, { requestId, ...meta }),
    info: (event, meta) => baseLogger.info(event, { requestId, ...meta }),
    warn: (event, meta) => baseLogger.warn(event, { requestId, ...meta }),
    error: (event, meta) => baseLogger.error(event, { requestId, ...meta }),
  };
}
