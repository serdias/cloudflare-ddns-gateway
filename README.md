# Cloudflare DDNS Gateway

A lightweight, self-hosted Dynamic DNS (DDNS) gateway built on Cloudflare
Workers that enables traditional DDNS clients — particularly the Huawei
HS8247W router — to automatically update Cloudflare DNS records.

The gateway acts as a protocol translation layer between legacy
DynDNS-compatible clients and the Cloudflare DNS REST API. It requires no
additional hardware, local software, virtual machines, or third-party DDNS
providers, and operates within the Cloudflare Workers free tier.

## Features

- Translates legacy DynDNS update requests (`GET /nic/update`) into
  Cloudflare DNS API updates.
- Supports the Huawei HS8247W router (`dyndns-custom` provider).
- HTTP Basic Authentication with timing-safe credential comparison.
- Hostname allowlist validation (single configured hostname for the MVP).
- Public IP detection via the Cloudflare-provided connecting IP (or the
  explicit `myip` parameter).
- Strict public IPv4 validation (rejects private, loopback, link-local,
  multicast, reserved, documentation, and CGNAT addresses).
- Idempotent DNS updates (no write when the IP is unchanged).
- HTTPS enforcement in production.
- Structured JSON logging with request-ID correlation.
- Rate limiting for update and authentication-failure requests.
- Diagnostic mode for Phase 1 router compatibility validation.

## Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/nic/update` | GET | DynDNS update endpoint. |
| `/health` | GET | Health check (no DNS API calls). |
| `/diagnostic` | GET | Diagnostic endpoint (sanitized request metadata). |

## Quick Start

### Local development

```bash
npm ci
cp .dev.vars.example .dev.vars
npm test
npm run typecheck
npm run dev
```

### Deploy

```bash
npx wrangler login
npx wrangler secret put CF_API_TOKEN
npx wrangler secret put DDNS_PASSWORD
npm ci
npm run typecheck
npm test
npx wrangler deploy
```

### Validate

```bash
curl --user router \
  "https://ddns.example.com/nic/update?hostname=home.example.com"
```

Expected response:

```
good ACTUAL_PUBLIC_IP
```

or

```
nochg ACTUAL_PUBLIC_IP
```

## Configuration

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `DDNS_HOSTNAME` | Yes | Authorized DNS hostname. |
| `CF_ZONE_ID` | Yes | Cloudflare zone identifier. |
| `CF_RECORD_ID` | Yes | Cloudflare DNS record identifier. |
| `DDNS_USERNAME` | Yes | Dedicated router username. |
| `IP_SOURCE` | No | `connecting-ip` (default) or `query`. |
| `REQUIRE_HTTPS` | No | Defaults to `true`. |
| `LOG_LEVEL` | No | Defaults to `info`. |
| `APP_VERSION` | No | Application version. |
| `MODE` | No | Defaults to `production`. |

### Secrets

| Secret | Description |
|---|---|
| `CF_API_TOKEN` | Scoped Cloudflare API token. |
| `DDNS_PASSWORD` | Dedicated router password. |

Secrets are stored using Cloudflare Workers Secrets and never committed to
Git.

## Project Structure

```
cloudflare-ddns-gateway/
├── src/
│   ├── index.ts
│   ├── config.ts
│   ├── types.ts
│   ├── handlers/
│   │   ├── update.ts
│   │   ├── health.ts
│   │   └── diagnostic.ts
│   ├── services/
│   │   └── cloudflare-dns.ts
│   ├── protocol/
│   │   └── dyndns.ts
│   ├── security/
│   │   ├── authentication.ts
│   │   └── validation.ts
│   └── utils/
│       ├── ip.ts
│       └── logger.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docs/
│   ├── architecture.md
│   ├── deployment.md
│   ├── router-configuration.md
│   ├── compatibility-report.md
│   ├── specification.md
│   └── troubleshooting.md
├── wrangler.jsonc
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── .gitignore
├── .dev.vars.example
├── AGENTS.md
└── README.md
```

## Testing

- **Unit tests** — `tests/unit/` — cover authentication parsing, credential
  validation, hostname normalization, IPv4 validation, public IP
  classification, IP source selection, DynDNS response formatting,
  configuration validation, Cloudflare API response parsing, and error
  mapping.
- **Integration tests** — `tests/integration/` — validate Worker request
  routing, authentication enforcement, HTTPS enforcement, DNS record
  lookup/update, unchanged-IP behavior, API error handling, and
  unauthorized-record protection.
- **Live end-to-end tests** — `tests/e2e/` — run against a real deployed
  Worker, a real Cloudflare-managed DNS record, a real scoped API token,
  and the physical Huawei HS8247W router.

Run the test suite:

```bash
npm test
```

## Documentation

- [architecture.md](./docs/architecture.md) — Logical architecture and module responsibilities.
- [deployment.md](./docs/deployment.md) — Full deployment procedure.
- [router-configuration.md](./docs/router-configuration.md) — Huawei HS8247W router configuration.
- [compatibility-report.md](./docs/compatibility-report.md) — Phase 1 compatibility validation results.
- [specification.md](./docs/specification.md) — Full project specification.
- [troubleshooting.md](./docs/troubleshooting.md) — Common issues and diagnosis.

## Status

The project is implemented and passing all automated tests. The Phase 1
compatibility validation against the physical router (HTTPS feasibility,
request format, response handling, retry behavior, update triggers) is
tracked in [compatibility-report.md](./docs/compatibility-report.md).

The project distinguishes between the following statuses, which are not
interchangeable:

- Implemented.
- Unit tested.
- Integration tested.
- Deployed.
- Validated against real infrastructure.
- Validated against the physical router.

## References

- [Cloudflare Dynamic DNS](https://developers.cloudflare.com/dns/manage-dns-records/how-to/managing-dynamic-ip-addresses/)
- [Cloudflare DNS API](https://developers.cloudflare.com/api/resources/dns/)
- [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- [Cloudflare Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- [Cloudflare Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
- [Cloudflare Workers Pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [Cloudflare API Tokens](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/)
- [Cloudflare HTTP Headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/)
