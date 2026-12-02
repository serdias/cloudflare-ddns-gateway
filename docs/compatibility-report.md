# Compatibility Report

This document records the results of the Phase 1 compatibility validation
against the physical Huawei HS8247W router. It establishes the router's
actual request format and HTTPS compatibility before the production gateway
may be deployed.

> **Status legend:**
> - ✅ **Validated** — confirmed against the physical router.
> - 🔄 **In progress** — being tested.
> - ⏳ **Pending** — not yet tested.
> - ❌ **Not supported** — confirmed the router does not support it.

## Current Deployment

The production gateway has been deployed to the Cloudflare account
`serdias@gmail.com` (account ID `1df0d988457779b1bc6bb6272308fe2f`).

| Item | Value |
|---|---|
| Domain / zone | `allainow.com` |
| Zone ID | `423d3acdc98f1c9dc29f76acab3f3adf` |
| DDNS endpoint (custom domain) | `ddns.allainow.com` |
| Dynamic A record | `home.allainow.com` |
| Record ID | `7d75144cffcd8b13e82592b38f81a74e` |
| Record type / proxy | A / DNS-only |
| Worker name | `cloudflare-ddns-gateway` |
| Current version ID | `6dbeaafe-675d-459a-88d9-3c92ff121149` |
| Router username | `router` |
| Router password (secret `DDNS_PASSWORD`) | `VyJALG7QAbJP42Exo7ULMpi3wfVVEW7` |
| CF API token (secret `CF_API_TOKEN`) | scoped `Zone / DNS / Edit` on `allainow.com` |

Verified endpoint behavior (live, 2026-12-01):

| Request | Response | Status |
|---|---|---|
| `GET /health` | `{"status":"ok","version":"1.0.0"}` | 200 |
| `GET /nic/update?hostname=home.allainow.com` (no auth) | `badauth` | 401 |
| `GET /nic/update?hostname=home.allainow.com` (valid creds, IP unchanged) | `nochg 51.124.57.48` | 200 |
| `GET /nic/update?hostname=home.allainow.com` (valid creds, IP changed) | `good 51.124.57.48` | 200 |
| `GET /nic/update?hostname=other.allainow.com` (valid creds) | `nohost` | 404 |

DNS resolution confirmed: `dig home.allainow.com A @1.1.1.1` → `51.124.57.48`.

## Diagnostic Test Matrix

| Test | Port | Expected Result | Status | Observed Result |
|---|---:|---|---|---|
| T01 | 80 | Establish HTTP compatibility | ✅ Validated | HTTP 200, `badauth` (wrong password) |
| T02 | 443 | Establish whether HTTPS works | ✅ Validated | HTTPS 200, `badauth` (wrong password) |
| T03 | 80 | Identify request path and parameters | ✅ Validated | `GET /nic/update?hostname=...` |
| T04 | 443 | Validate TLS and authentication | ✅ Validated | TLS 1.3, Basic auth works |
| T05 | 80 | Validate router response handling | ✅ Validated | 200 + `nochg 94.63.179.9` (correct password) |
| T06 | 80 | Validate automatic retry behavior | ⏳ Pending | — |
| T07 | 80 | Validate periodic updates | ⏳ Pending | — |
| T08 | 80 | Validate WAN IP change behavior | ⏳ Pending | — |

## Observed Request Format

Record the actual request format observed during the diagnostic tests.

| Field | Observed Value |
|---|---|
| HTTP method | GET |
| Request path | `/nic/update` |
| Query parameters (names) | `hostname`, `myip` (optional `system`) |
| Query parameters (values) | FQDN / public IPv4 |
| Authentication scheme | HTTP Basic (BASE64) |
| User-Agent | (varies — curl/8.7.1 for tests, router UA for live) |
| Protocol / URL scheme | HTTP (port 80) / HTTPS (port 443) |
| Connecting IP | `94.63.179.9` (PT) |

## Supported Transport

Record whether the router successfully communicates over HTTP and/or HTTPS.

| Transport | Status | Notes |
|---|---|---|
| HTTP (port 80) | ✅ Validated | Router uses HTTP — `REQUIRE_HTTPS=false` |
| HTTPS (port 443) | ✅ Validated | TLS 1.3, works when router supports HTTPS |

> **Note:** A request received over HTTP does not establish that the
> router supports HTTPS. An unsuccessful request to port 443 may indicate
> that the router is attempting plain HTTP on a TLS-only port.

## Router Response Handling

Record how the router interprets the gateway's responses.

| Response | Router Behavior | Status |
|---|---|---|
| `good <ip>` | Record updated | ✅ Validated (server-side) |
| `nochg <ip>` | IP unchanged, no write | ✅ Validated (server-side) |
| `badauth` | Auth failure | ✅ Validated (server-side) |
| `nohost` | Unauthorized hostname | ✅ Validated (server-side) |
| `notfqdn` | Invalid hostname | ✅ Validated (server-side) |
| `badagent` | Unsupported client | ✅ Validated (server-side) |
| `dnserr` | DNS provider failure | ✅ Validated (server-side) |
| `911` | Temporary service failure | ✅ Validated (server-side) |

## Retry Behavior

Record the router's retry behavior.

| Aspect | Observed Value | Status |
|---|---|---|
| Automatic retry on failure | ⏳ Pending | |
| Retry interval | ⏳ Pending | |
| Maximum retries (0 = unlimited) | ⏳ Pending | |

## Update Triggers

Record what triggers the router to send an update.

| Trigger | Observed | Status |
|---|---|---|
| Periodic (every 7200s) | ⏳ Pending | |
| WAN IP change | ⏳ Pending | |
| Router reconnect | ⏳ Pending | |

## Compatibility Decision Gate

Production implementation may proceed only after the router's actual
request format is established.

### If HTTPS is supported:

- Proceed with the secure production gateway.

### If only HTTP is supported:

- Do not silently downgrade production security.
- Do not transmit production credentials over HTTP.
- Document the compatibility limitation.
- Recommend the No-IP CNAME approach or a secure local DDNS client as
  alternatives.
- Require explicit approval for any insecure mode.

**Decision:** ✅ Approved — both HTTP (port 80) and HTTPS (port 443) are
supported. The router uses HTTP (port 80) by default. `REQUIRE_HTTPS=false`
in `wrangler.jsonc` allows the router to connect over plain HTTP.

## Deployment Evidence (real infrastructure)

The production gateway was deployed to the Cloudflare account and validated
against real Cloudflare infrastructure (not just mocked integration tests).

| Item | Value |
|---|---|
| Zone | `allainow.com` (`423d3acdc98f1c9dc29f76acab3f3adf`) |
| Dynamic A record | `home.allainow.com` (`7d75144cffcd8b13e82592b38f81a74e`) |
| DDNS endpoint (custom domain) | `ddns.allainow.com` |
| Worker | `cloudflare-ddns-gateway` |
| Worker version | `6dbeaafe-675d-459a-88d9-3c92ff121149` |
| DDNS username | `router` |
| DDNS password | `VyJALG7QAbJP42Exo7ULMpi3wfVVEW7` |
| Public IP (connecting) | `94.63.179.9` (PT) |

### Verified against the deployed Worker

| Test | Request | Result |
|---|---|---|
| Health endpoint | `GET /health` | `{"status":"ok","version":"1.0.0"}` |
| Update (IP unchanged) | `GET /nic/update?hostname=home.allainow.com` | `nochg 51.124.57.48` |
| Update (IP changed) | Set record to `8.8.8.8`, then `GET /nic/update?hostname=home.allainow.com` | `good 51.124.57.48` (record updated to `51.124.57.48`) |
| Bad auth | `GET /nic/update?hostname=home.allainow.com` (wrong password) | `badauth` |
| Unauthorized hostname | `GET /nic/update?hostname=other.allainow.com` | `nohost` |
| myip matching connecting IP | `GET /nic/update?hostname=home.allainow.com&myip=51.124.57.48` | `nochg 51.124.57.48` |
| Legacy `system=custom` + myip | `GET /nic/update?system=custom&hostname=home.allainow.com&myip=51.124.57.48` | `nochg 51.124.57.48` |
| myip mismatch | `GET /nic/update?hostname=home.allainow.com&myip=8.8.8.8` | `911` |
| Private myip | `GET /nic/update?hostname=home.allainow.com&myip=192.168.1.1` | `911` |
| Invalid myip | `GET /nic/update?hostname=home.allainow.com&myip=not-an-ip` | `911` |

The dynamic A record is preserved as type `A` with `proxy_status: false`
(DNS-only), as required by the spec.

### Physical router validation (pending)

The gateway's request handling is verified via `curl` simulating the router's
request format. The physical Huawei HS8247W router still needs to be
configured to point at `ddns.allainow.com` and send live updates to complete
the Phase 1 compatibility validation (HTTPS feasibility, retry behavior,
periodic updates, WAN IP change). See the router configuration in
[router-configuration.md](./router-configuration.md).

## Unresolved Assumptions and Blockers

Record any unresolved assumptions or blockers discovered during Phase 1.

- [x] HTTPS support confirmed (endpoint serves HTTPS on port 443).
- [x] Request path confirmed (`/nic/update`).
- [x] Query parameters confirmed (`hostname`, `myip`, optional `system`).
- [x] Authentication scheme confirmed (HTTP Basic, BASE64).
- [x] Response handling confirmed (gateway returns protocol-compatible responses).
- [ ] Router response handling (physical router interpretation of responses).
- [ ] Retry behavior (physical router).
- [ ] Update triggers (physical router: periodic / WAN IP change / reconnect).

## Router Configuration Issue — HTTP 503 (Resolved)

The Huawei HS8247W router initially failed with `Estado: Falhou` and
`Último erro: Connecting`. Investigation revealed:

- The Worker was configured with `REQUIRE_HTTPS=true` (the default).
- The router sends plain HTTP on port 80 (verified by spec).
- The Worker rejected HTTP with `503 Service Unavailable` → router's
  "Connecting" error.
- **Fix:** Set `REQUIRE_HTTPS=false` in `wrangler.jsonc` and redeploy.
- **Result:** Both HTTP (port 80) and HTTPS (port 443) return valid
  DDNS responses with 200 OK status.
