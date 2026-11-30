# Architecture

## Overview

The Cloudflare DDNS Gateway is a lightweight, self-hosted Dynamic DNS
gateway built on Cloudflare Workers. It acts as a protocol translation
layer between legacy DynDNS-compatible clients (notably the Huawei
HS8247W router) and the Cloudflare DNS REST API.

No additional hardware, local software, virtual machines, or third-party
DDNS providers are required. The entire solution runs on the Cloudflare
Workers free tier.

## Logical Architecture

```mermaid
flowchart TD
    R[Huawei HS8247W Router]
    W[Cloudflare Worker]
    A[Authentication]
    V[Request Validation]
    D[IP Detection]
    S[DNS Update Service]
    C[Cloudflare DNS API]
    DNS[Cloudflare DNS Record]
    L[Structured Logging]

    R -->|DynDNS Request| W
    W --> A
    A --> V
    V --> D
    D --> S
    S --> C
    C --> DNS
    W --> L
    S --> L
```

## Request Sequence

```mermaid
sequenceDiagram
    participant R as Router
    participant W as Worker
    participant C as Cloudflare DNS API

    R->>W: GET /nic/update
    W->>W: Authenticate client
    W->>W: Validate hostname and IP
    W->>C: Retrieve DNS record
    C-->>W: Current DNS record

    alt IP address changed
        W->>C: PATCH DNS record
        C-->>W: Update result
        W-->>R: good IP_ADDRESS
    else IP address unchanged
        W-->>R: nochg IP_ADDRESS
    end
```

## Module Responsibilities

The codebase is organized by responsibility. Each module has a single,
clear purpose and depends only on lower-level modules.

| Module | Responsibility |
|---|---|
| `src/index.ts` | Worker `fetch` handler. Routes incoming requests to the appropriate handler. |
| `src/config.ts` | Loads and validates the application configuration from the Worker environment. Enforces which fields are required for the active mode (production vs diagnostic). |
| `src/types.ts` | Shared TypeScript types: `WorkerEnv`, `AppConfig`, `DnsRecord`, `DynDnsResult`, `DiagnosticMetadata`. |
| `src/handlers/update.ts` | Production `GET /nic/update` handler. Orchestrates the full update flow. |
| `src/handlers/health.ts` | `GET /health` endpoint. Returns a small JSON status object without performing DNS API calls. |
| `src/handlers/diagnostic.ts` | Diagnostic handler. Logs sanitized request metadata and returns a protocol-compatible response without touching DNS records. |
| `src/services/cloudflare-dns.ts` | `CloudflareDnsClient` — the Cloudflare DNS API wrapper (record lookup and update). Includes error mapping to DynDNS results. |
| `src/protocol/dyndns.ts` | DynDNS protocol handling: response formatting and request parsing. |
| `src/security/authentication.ts` | HTTP Basic Authentication parsing and timing-safe credential verification. |
| `src/security/validation.ts` | Hostname normalization, FQDN validation, and allowlist enforcement. |
| `src/security/rate-limiting.ts` | In-memory sliding-window rate limiter for update and auth-failure requests. |
| `src/utils/ip.ts` | IPv4 parsing and public-IP classification (private, loopback, link-local, multicast, reserved, documentation, CGNAT). |
| `src/utils/logger.ts` | Structured JSON logger with level filtering and request-ID correlation. |

## Update Flow

The production update handler (`src/handlers/update.ts`) executes the
following steps in order:

1. **Parse the request** — extract method, path, `hostname`, `myip`, and `system` parameters.
2. **Validate the HTTP method** — only `GET` is supported; otherwise `badagent`.
3. **Validate the path** — must be `/nic/update`; otherwise `404`.
4. **Enforce HTTPS** — when `REQUIRE_HTTPS` is true, reject non-HTTPS requests with `911`.
5. **Rate limiting** — per-client-IP sliding window for update requests.
6. **Authentication** — HTTP Basic auth; timing-safe comparison. Failure returns `badauth`.
7. **Hostname validation** — present, single, valid FQDN, and in the allowlist. Failures return `nohost` or `notfqdn`.
8. **IP detection and validation** — select the IP from the configured source (`connecting-ip` or `query`), validate it is a globally routable public IPv4, and reject mismatches.
9. **DNS record lookup** — `GET /client/v4/zones/{zone_id}/dns_records/{record_id}`.
10. **Validate the record** — must be an A record, match the configured hostname, and match the configured record ID. Failures return `dnserr`.
11. **Idempotency check** — if the record already contains the IP, return `nochg` without a write.
12. **DNS record update** — `PATCH /client/v4/zones/{zone_id}/dns_records/{record_id}` with body `{"content": "<ip>"}`.
13. **Response** — return `good <ip>` on success.

## Security Model

- **Least privilege:** The Cloudflare API token has only `Zone / DNS / Edit` permission restricted to the target zone. The application-level record allowlist further restricts updates to the single configured record.
- **Transport security:** HTTPS is required in production. Non-HTTPS update requests are rejected.
- **Secret management:** Credentials are stored as Cloudflare Workers Secrets and never committed to Git.
- **Abuse protection:** Rate limiting is applied to update requests and (more strictly) to authentication failures.
- **Input validation:** Methods, hostnames, and IPs are validated; duplicated or ambiguous critical parameters are rejected.
- **Logging privacy:** Authorization headers, passwords, tokens, and full unfiltered URLs are never logged.

## IP Detection

Two IP detection mechanisms are supported, selected by the `IP_SOURCE`
configuration:

1. **`connecting-ip` (default):** Uses the `CF-Connecting-IP` header supplied by Cloudflare's trusted ingress. This is the recommended production policy because it reflects the actual client's public IP.
2. **`query`:** Uses the explicit `myip` query parameter.

When `IP_SOURCE=connecting-ip`, an optional `myip` parameter is validated and compared against the connecting IP; mismatches are rejected by default.

The `X-Forwarded-For` header is not trusted on its own.

## Idempotency

Cloudflare DNS is the authoritative source of the current record value. No
persistent database is required. Before writing, the gateway reads the
current record and only issues a `PATCH` when the IP differs. This makes
repeated updates idempotent and avoids unnecessary writes.

## Diagnostic Mode

A separately deployed diagnostic environment (`MODE=diagnostic`) is used
during Phase 1 to establish the router's actual request format. It:

- Never updates DNS records.
- Uses disposable credentials.
- Logs sanitized request metadata.
- Returns protocol-compatible responses.

Diagnostic mode only requires `DDNS_USERNAME` and `DDNS_PASSWORD`; it does
not require the Cloudflare DNS API token or zone/record IDs.

## Technology Stack

- TypeScript (strict mode)
- Cloudflare Workers runtime
- Native `fetch` API (no runtime dependencies)
- Vitest with the `@cloudflare/vitest-plugin`
- Wrangler CLI

Hono may be used if justified, but the preferred implementation uses native
Worker APIs.
