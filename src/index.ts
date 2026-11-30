import type { AppConfig, WorkerEnv } from "./types.js";
import { loadConfig } from "./config.js";
import { createLogger, createRequestLogger, resolveLogLevel } from "./utils/logger.js";
import { handleHealth } from "./handlers/health.js";
import { handleUpdate } from "./handlers/update.js";
import { handleDiagnostic } from "./handlers/diagnostic.js";

/**
 * The Worker fetch handler.
 *
 * Routes incoming requests:
 *   GET /health       -> health endpoint
 *   GET /nic/update   -> update handler (or diagnostic in diagnostic mode)
 *   GET /diagnostic   -> diagnostic handler
 *   otherwise         -> 404
 */
export async function fetchHandler(
  request: Request,
  env: WorkerEnv,
  ctx: ExecutionContext,
): Promise<Response> {
  const baseLogger = createLogger(resolveLogLevel(env.LOG_LEVEL));

  let config: AppConfig;
  try {
    config = loadConfig(env);
  } catch (error) {
    baseLogger.error("config.loaded", { reason: "invalid_config", message: (error as Error).message });
    return new Response("badagent\n", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  const requestId = crypto.randomUUID();
  const logger = createRequestLogger(baseLogger, requestId);

  const url = new URL(request.url);
  const path = url.pathname;
  logger.info("ddns.request", { path, method: request.method });

  switch (path) {
    case "/health":
      return handleHealth(config);
    case "/nic/update":
      if (config.mode === "diagnostic") {
        return handleDiagnostic(request, config, logger);
      }
      return handleUpdate(request, config, logger);
    case "/diagnostic":
      return handleDiagnostic(request, config, logger);
    default:
      return new Response("not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

export default {
  fetch: fetchHandler,
};
