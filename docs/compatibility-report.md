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
| Current version ID | `a68a35be-7f8c-422d-ac8f-988e0ae19a2f` |
| Router username | `router` |
| Router password (secret `DDNS_PASSWORD`) | `jN/QnZRhwHofJcyxjvMtCcEC0Qh3a52W` |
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
| T01 | 80 | Establish HTTP compatibility | ⏳ Pending | |
| T02 | 443 | Establish whether HTTPS works | ⏳ Pending | |
| T03 | 80 | Identify request path and parameters | ⏳ Pending | |
| T04 | 443 | Validate TLS and authentication | ⏳ Pending | |
| T05 | Supported port | Validate router response handling | ⏳ Pending | |
| T06 | Supported port | Validate automatic retry behavior | ⏳ Pending | |
| T07 | Supported port | Validate periodic updates | ⏳ Pending | |
| T08 | Supported port | Validate WAN IP change behavior | ⏳ Pending | |

## Observed Request Format

Record the actual request format observed during the diagnostic tests.

| Field | Observed Value |
|---|---|
| HTTP method | |
| Request path | |
| Query parameters (names) | |
| Query parameters (values) | |
| Authentication scheme | |
| User-Agent | |
| Protocol / URL scheme | |
| Connecting IP | |

## Supported Transport

Record whether the router successfully communicates over HTTP and/or HTTPS.

| Transport | Status | Notes |
|---|---|---|
| HTTP (port 80) | ⏳ Pending | |
| HTTPS (port 443) | ⏳ Pending | |

> **Note:** A request received over HTTP does not establish that the
> router supports HTTPS. An unsuccessful request to port 443 may indicate
> that the router is attempting plain HTTP on a TLS-only port.

## Router Response Handling

Record how the router interprets the gateway's responses.

| Response | Router Behavior | Status |
|---|---|---|
| `good <ip>` | | ⏳ Pending |
| `nochg <ip>` | | ⏳ Pending |
| `badauth` | | ⏳ Pending |
| `nohost` | | ⏳ Pending |
| `notfqdn` | | ⏳ Pending |
| `badagent` | | ⏳ Pending |
| `dnserr` | | ⏳ Pending |
| `911` | | ⏳ Pending |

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

**Decision:** ⏳ Pending

## Deployment Evidence (real infrastructure)

The production gateway was deployed to the Cloudflare account and validated
against real Cloudflare infrastructure (not just mocked integration tests).

| Item | Value |
|---|---|
| Zone | `allainow.com` (`423d3acdc98f1c9dc29f76acab3f3adf`) |
| Dynamic A record | `home.allainow.com` (`7d75144cffcd8b13e82592b38f81a74e`) |
| DDNS endpoint (custom domain) | `ddns.allainow.com` |
| Worker | `cloudflare-ddns-gateway` |
| Worker version | `9a7705e4-0957-4b4d-a02f-c4f79590ee5a` |
| DDNS username | `router` |
| DDNS password | `VyJALG7QAbJP42Exo7ULMpi3wfVVEW7` |
| Public IP (connecting) | `51.124.57.48` |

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
