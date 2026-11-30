# Troubleshooting

This document covers common issues and how to diagnose them.

## Verifying the Gateway Is Deployed

1. Check the health endpoint:

   ```bash
   curl "https://ddns.example.com/health"
   ```

   Expected response:

   ```json
   { "status": "ok", "version": "1.0.0" }
   ```

2. If the health endpoint returns 404 or a connection error, the Worker is
   not deployed or the custom domain is not routed to it.

## Authentication Failures (`badauth`)

If the router receives `badauth`:

1. Verify the username and password in the router configuration match the
   `DDNS_USERNAME` and `DDNS_PASSWORD` values configured in the Worker.
2. Verify the authentication encoding is set to `BASE64` in the router.
3. Verify the router is using the correct authentication scheme (Basic).
4. Check the Worker logs for `ddns.auth.failed` events.

## Hostname Failures (`nohost` / `notfqdn`)

If the router receives `nohost`:

1. Verify the `hostname` query parameter matches the `DDNS_HOSTNAME`
   configuration (case and trailing dots are normalized).
2. Verify the hostname is present and not duplicated.

If the router receives `notfqdn`:

1. Verify the hostname is a valid FQDN (at least two labels, each 1–63
   characters, starting and ending with an alphanumeric character).

## IP Address Failures (`911`)

If the router receives `911` (temporary service failure):

1. **Private/invalid IP:** The selected IP is not a globally routable
   public IPv4 address. Check the `CF-Connecting-IP` header and the `myip`
   parameter.
2. **IP mismatch:** When `IP_SOURCE=connecting-ip`, the `myip` parameter
   (if supplied) must match the connecting IP.
3. **Missing connecting IP:** The `CF-Connecting-IP` header is not present
   (e.g., the request is not coming through Cloudflare's trusted ingress).
4. **Rate limiting:** Too many update or auth-failure requests within the
   window.

## DNS Provider Failures (`dnserr`)

If the router receives `dnserr`:

1. Verify the `CF_API_TOKEN` is valid and has `Zone / DNS / Edit`
   permission for the target zone.
2. Verify the `CF_ZONE_ID` and `CF_RECORD_ID` are correct.
3. Verify the DNS record exists and is an A record.
4. Verify the record name matches the configured hostname.
5. Check the Worker logs for `ddns.provider.error` events.

## Temporary Service Failures (`911`)

If the router receives `911` due to a Cloudflare API failure:

1. **API rate limit (429):** The Cloudflare API is rate-limiting requests.
   Check the Worker logs for `ddns.provider.error` with `result:
   service_failure`.
2. **Server error (5xx):** A temporary Cloudflare API failure.
3. **Timeout:** The Cloudflare API did not respond within the 5-second
   timeout.

## HTTPS vs HTTP

If production requests over HTTP are rejected with `911`:

1. Verify `REQUIRE_HTTPS` is set to `true` (the default).
2. Verify the router is using port 443.
3. Verify HTTPS compatibility has been established (see
   [compatibility-report.md](./compatibility-report.md)).

If the router is not supporting HTTPS, do not silently downgrade production
security. Consider the No-IP CNAME approach or a secure local DDNS client
as alternatives.

## Checking Worker Logs

Use Cloudflare Workers Observability to view sanitized log entries. Each
log entry is a single-line JSON object of the form:

```json
{
  "timestamp": "2026-11-29T12:00:00Z",
  "level": "info",
  "event": "ddns.update",
  "requestId": "generated-request-id",
  "ip": "203.0.113.10",
  "durationMs": 142
}
```

### Event Types

| Event | Meaning |
|---|---|
| `ddns.request` | Incoming request received. |
| `ddns.auth.failed` | Authentication failed. |
| `ddns.validation.failed` | Request validation failed. |
| `ddns.ip.mismatch` | IP mismatch between connecting IP and myip. |
| `ddns.update` | DNS record updated. |
| `ddns.unchanged` | IP address unchanged (no write). |
| `ddns.provider.error` | Cloudflare DNS API failure. |
| `ddns.rate_limited` | Rate limit exceeded. |
| `ddns.diagnostic` | Diagnostic request processed. |

## Verifying DNS Resolution

```bash
dig home.example.com A @1.1.1.1
```

Confirm that:

- The resolved IP matches the home public IP.
- The router reports a successful update.
- Worker logs show a successful operation.
- Repeated updates do not cause unnecessary writes.

## Resetting to No-IP

If the production gateway fails and you need to roll back:

1. Re-enable the existing No-IP configuration.
2. Restore the previous DNS configuration.
3. Disable the production Worker route if necessary.
4. Investigate sanitized Worker logs.
5. Correct the issue in the test environment.
6. Repeat end-to-end validation.
