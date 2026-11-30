# AGENTS.md

Instructions for coding agents working on the Cloudflare DDNS Gateway.

## Read First

1. Read [docs/specification.md](./docs/specification.md) before implementing
   anything.
2. Review the current official Cloudflare documentation.
3. Validate assumptions against the actual platform.

## Implementation Order

1. Implement Phase 1 (router compatibility validation) before production
   integration.
2. Stop at the compatibility decision gate.
3. Request real credentials and router interaction only when required.
4. Never invent test results.
5. Never substitute mocked integrations for live end-to-end validation.
6. Never silently weaken security requirements.
7. Never introduce paid services without approval.
8. Never overwrite the existing working DDNS configuration without
   approval.
9. Maintain a record of implementation decisions.
10. Document unresolved assumptions and blockers.
11. Execute tests before claiming completion.
12. Provide concrete evidence for every completed acceptance criterion.
13. Keep the implementation simple and maintainable.

## Status Tracking

Distinguish between the following statuses, which are not interchangeable:

- **Implemented.**
- **Unit tested.**
- **Integration tested.**
- **Deployed.**
- **Validated against real infrastructure.**
- **Validated against the physical router.**

Record the status of each acceptance criterion in
[docs/compatibility-report.md](./docs/compatibility-report.md) and the
acceptance criteria in the specification.

## Commands

```bash
npm ci                 # install dependencies
npm test               # run the test suite (vitest)
npm run typecheck      # type-check src and tests
npm run build          # build the Worker (wrangler build)
npm run dev            # run the Worker in local development mode
npm run deploy         # deploy the Worker (wrangler deploy)
```

## Testing

- **Unit tests** live in `tests/unit/`. They may use mocks and test doubles.
- **Integration tests** live in `tests/integration/`. They validate the
  Worker's request handling with the Cloudflare API mocked.
- **Live end-to-end tests** live in `tests/e2e/`. They run against a real
  deployed Worker, a real Cloudflare-managed DNS record, a real scoped API
  token, and the physical Huawei HS8247W router.

Mocks and test doubles may be used in isolated unit tests, but they must not
be used as evidence that the production integration or physical router works.

## Code Conventions

- **Strict TypeScript.** The project uses `strict: true` in
  `tsconfig.json`.
- **Clear separation of responsibilities.** Each module has a single, clear
  purpose (see [docs/architecture.md](./docs/architecture.md)).
- **Minimal dependencies.** Avoid unnecessary runtime dependencies. The
  preferred implementation uses native Worker APIs (`fetch`,
  `Response`, `Request`, `URL`, `atob`, `crypto`).
- **Portability.** The DDNS protocol handling must be independent of
  Huawei-specific behavior wherever possible. Additional router support
  should not require changes to the Cloudflare DNS service layer.

## Security Rules

- Use timing-safe credential comparison.
- Never expose the Cloudflare API token to the router.
- Use credentials dedicated exclusively to DDNS.
- Require HTTPS in production.
- Do not assume port 443 implies HTTPS.
- Do not redirect credential-bearing HTTP requests as a substitute for
  secure transport.
- Never log Authorization headers, passwords, tokens, or complete
  unfiltered request URLs.
- Validate that the selected IP is a globally routable public IPv4 address.
- Reject ambiguous or duplicated critical parameters.
- Never construct arbitrary upstream API URLs from untrusted request
  parameters.

## Response Formatting

The DynDNS protocol returns one of these exact plain-text strings (with a
trailing newline):

```
good <ip>
nochg <ip>
badauth
nohost
notfqdn
badagent
dnserr
911
```

The HTTP status code is chosen to be semantically appropriate, but the exact
status code and body format must be validated against the physical router
(see [docs/compatibility-report.md](./docs/compatibility-report.md)).

## Logging

Use the structured JSON logger in `src/utils/logger.ts`. Log entries are
emitted as single-line JSON objects. Every log entry in a request is
correlated via a request ID.

Use the following event types:

- `ddns.request`
- `ddns.auth.failed`
- `ddns.validation.failed`
- `ddns.ip.mismatch`
- `ddns.update`
- `ddns.unchanged`
- `ddns.provider.error`
- `ddns.rate_limited`
- `ddns.diagnostic`
