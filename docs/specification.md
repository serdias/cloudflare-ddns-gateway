# Cloudflare DDNS Gateway

## 1. Project Overview

Build a lightweight, self-hosted Dynamic DNS (DDNS) gateway
using Cloudflare Workers that enables traditional DDNS
clients, particularly the Huawei HS8247W router, to
automatically update Cloudflare DNS records.

The gateway shall act as a protocol translation layer
between legacy DynDNS-compatible clients and the
Cloudflare DNS REST API.

The solution must not require additional hardware,
local software, virtual machines, or third-party
DDNS providers.

## 2. Objectives

- Replace the existing No-IP dependency.
- Support the Huawei HS8247W router.
- Support traditional DynDNS update requests.
- Automatically update Cloudflare DNS records.
- Support custom domains managed by Cloudflare.
- Operate within the Cloudflare Workers free tier.
- Minimize infrastructure and maintenance requirements.
- Securely manage authentication and API credentials.
- Provide diagnostic capabilities for legacy DDNS clients.
- Be reusable with other compatible routers.

## 3. Non-Goals

- Providing an authoritative DNS server.
- Building a graphical administration interface.
- Providing a VPN or reverse proxy.
- Circumventing ISP CGNAT restrictions.
- Supporting arbitrary DNS record modifications.
- Building a multi-tenant commercial DDNS platform.
- Requiring software running inside the home network.

## 4. Target Environment

### 4.1 Router

| Property | Value |
|---|---|
| Manufacturer | Huawei |
| Model | HS8247W |
| ISP firmware | Amigo Portugal |
| DDNS provider | dyndns-custom |
| Custom server hostname | Supported |
| Custom server port | Supported |
| Authentication encoding | BASE64 |
| Default server port | 80 |
| Minimum update interval | 7200 seconds |
| Maximum update interval | 2592000 seconds |
| Unlimited retries | Supported, value 0 |
| HTTPS support | Not yet validated |

The existing No-IP configuration is operational
and must remain available until the new solution
has been successfully validated.

### 4.2 Cloud Infrastructure

- Cloudflare Workers
- Cloudflare DNS
- Cloudflare API Tokens
- Cloudflare Workers Secrets
- Cloudflare Workers Observability
- Wrangler CLI

### 4.3 Technology Stack

- TypeScript
- Cloudflare Workers Runtime
- Native Fetch API
- Vitest
- Cloudflare Workers testing integration
- Wrangler
- npm

Avoid unnecessary runtime dependencies.

Hono may be used if justified, but the preferred
implementation should use native Worker APIs.

## 5. Architecture

### 5.1 Logical Architecture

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

### 5.2 Example DNS Configuration

| Record | Type | Purpose |
|---|---|---|
| ddns.example.com | Worker Custom Domain | DDNS endpoint |
| home.example.com | A | Dynamic home IPv4 address |

The DDNS endpoint must be independent of the
dynamic DNS record being updated.

The home DNS record must default to DNS-only mode,
without Cloudflare proxying.

### 5.3 Request Sequence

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

## 6. Implementation Phases

### Phase 1 - Router Compatibility Validation

The first implementation milestone must establish
the actual behavior of the Huawei DDNS client.

Do not assume that changing the router's port to
443 enables HTTPS.

Implement a diagnostic Worker endpoint that:

- Accepts incoming HTTP and HTTPS requests.
- Identifies the HTTP method.
- Identifies the request path.
- Identifies the HTTP protocol and URL scheme.
- Identifies query parameter names.
- Identifies whether authentication is present.
- Identifies the authentication scheme.
- Identifies the User-Agent.
- Identifies the connecting IP address.
- Returns a DynDNS-compatible response.
- Does not modify any DNS records.
- Does not require a Cloudflare DNS API token.

Never log Authorization header values, passwords,
tokens, or complete unfiltered request URLs.

Use disposable credentials during diagnostic tests.

#### 6.1 Diagnostic Test Matrix

| Test | Port | Expected Result |
|---|---:|---|
| T01 | 80 | Establish HTTP compatibility |
| T02 | 443 | Establish whether HTTPS works |
| T03 | 80 | Identify request path and parameters |
| T04 | 443 | Validate TLS and authentication |
| T05 | Supported port | Validate router response handling |
| T06 | Supported port | Validate automatic retry behavior |
| T07 | Supported port | Validate periodic updates |
| T08 | Supported port | Validate WAN IP change behavior |

Cloudflare HTTPS redirect rules must not interfere
with the HTTP diagnostic test.

A request received over HTTP does not establish
that the router supports HTTPS.

An unsuccessful request to port 443 may indicate
that the router is attempting plain HTTP on a
TLS-only port.

#### 6.2 Diagnostic Router Configuration

| Setting | Value |
|---|---|
| Ativar DDNS | Enabled |
| Nome da WAN | Internet |
| Fornecedor de serviços | dyndns-custom |
| Nome de domínio | test.example.com |
| Nome de utilizador | diagnostic |
| Palavra-passe | Disposable test secret |
| Nome de anfitrião | ddns.example.com |
| Porta de serviço | 80 or 443 |
| Intervalo de atualização | 7200 |
| Número de tentativas | Limited during testing |
| Modo de encriptação | BASE64 |

Use a separate DDNS configuration entry if the
router permits it.

Do not overwrite the working No-IP configuration
unless necessary and explicitly approved.

#### 6.3 Compatibility Decision Gate

Production implementation may proceed only after
the router's actual request format is established.

If HTTPS is supported:

- Proceed with the secure production gateway.

If only HTTP is supported:

- Do not silently downgrade production security.
- Do not transmit production credentials over HTTP.
- Document the compatibility limitation.
- Recommend the No-IP CNAME approach or a secure
  local DDNS client as alternatives.
- Require explicit approval for any insecure mode.

Base64 encoding must never be treated as encryption.

### Phase 2 - Production Gateway

Implement the production DDNS gateway based on the
actual protocol observed during Phase 1.

## 7. Functional Requirements

### FR-001 - DynDNS Endpoint

The Worker must expose:

    GET /nic/update

Expected request:

    GET /nic/update?hostname=home.example.com&myip=203.0.113.10

Legacy DynDNS Custom clients may send:

    GET /nic/update?system=custom&hostname=home.example.com&myip=203.0.113.10

The implementation must tolerate recognized legacy
parameters that do not alter the requested behavior.

Support for additional paths or request formats
must be based on diagnostic evidence.

### FR-002 - Client Authentication

Support HTTP Basic Authentication:

    Authorization: Basic BASE64(username:password)

The gateway must:

- Decode and validate credentials.
- Reject missing or malformed authentication.
- Use timing-safe credential comparison.
- Return a DynDNS-compatible authentication failure.
- Never expose the Cloudflare API token to the router.
- Use credentials dedicated exclusively to DDNS.

Production authentication must require HTTPS.

### FR-003 - Hostname Validation

Only explicitly configured DNS hostnames may be
updated.

For the MVP, support one configured hostname.

Example:

    DDNS_HOSTNAME=home.example.com

Reject:

- Unrecognized hostnames.
- Multiple hostnames in a single request.
- Wildcard hostnames.
- Requests to modify the zone apex unless explicitly
  configured.
- Requests to modify unrelated DNS records.

Normalize hostname case and trailing dots before
performing an exact allowlist comparison.

### FR-004 - Public IP Detection

The gateway must support two IP detection mechanisms:

1. Cloudflare-provided connecting IP.
2. Explicit myip query parameter.

The default production policy must use the
Cloudflare-provided connecting IPv4 address.

Use the CF-Connecting-IP header supplied by
Cloudflare's trusted ingress.

Do not trust arbitrary X-Forwarded-For headers.

If myip is supplied, validate it and compare it
with the observed connecting IP.

Reject mismatches by default.

An optional explicitly configured policy may
allow the supplied IP if required by the router.

### FR-005 - IP Address Validation

The gateway must validate that the selected IP:

- Is syntactically valid IPv4.
- Is globally routable.
- Is not a private IP address.
- Is not a loopback address.
- Is not a link-local address.
- Is not a multicast address.
- Is not a reserved or documentation address.
- Is not a carrier-grade NAT address.

IPv6 and AAAA records are outside the MVP scope.

Use documentation IP addresses only in examples
and isolated unit tests.

### FR-006 - DNS Record Lookup

Retrieve the configured DNS record using:

    GET /client/v4/zones/{zone_id}/dns_records/{record_id}

Validate that the returned record:

- Belongs to the configured zone.
- Matches the configured hostname.
- Is an A record.
- Matches the configured record identifier.

The gateway must not automatically discover or
modify arbitrary DNS records.

### FR-007 - DNS Record Update

When the current DNS record differs from the
validated public IP, update it using:

    PATCH /client/v4/zones/{zone_id}/dns_records/{record_id}

Request body:

    {
      "content": "203.0.113.10"
    }

Preserve the existing:

- Record name.
- Record type.
- TTL.
- Proxy status.
- Comments.
- Tags.
- Other unrelated record settings.

Validate both the HTTP status and the Cloudflare
API response success field.

### FR-008 - Idempotency

If the current DNS record already contains the
requested IP address:

- Do not perform a DNS write operation.
- Return the DynDNS nochg response.
- Record the operation as successful.

No persistent database is required for the MVP.

Cloudflare DNS is the authoritative source of the
current record value.

### FR-009 - DynDNS Responses

Responses must use plain text and be compatible
with traditional DynDNS clients.

| Response | Meaning |
|---|---|
| good IP_ADDRESS | DNS record updated |
| nochg IP_ADDRESS | IP address unchanged |
| badauth | Authentication failed |
| nohost | Hostname not authorized or missing |
| notfqdn | Invalid hostname |
| badagent | Unsupported client or request |
| dnserr | DNS provider failure |
| 911 | Temporary service failure |

HTTP status codes and exact response formatting
must be validated against the physical router.

Never return internal stack traces, API tokens,
or Cloudflare API error payloads to the client.

### FR-010 - Health Endpoint

Expose:

    GET /health

Example response:

    {
      "status": "ok",
      "version": "1.0.0"
    }

The endpoint must not disclose:

- Configured DNS hostnames.
- Current home IP address.
- Zone identifiers.
- Record identifiers.
- Credentials.
- API tokens.

The health endpoint must not perform DNS API calls.

### FR-011 - Diagnostic Mode

Support a separately deployed diagnostic environment.

Diagnostic mode must:

- Never update DNS.
- Use disposable credentials.
- Log sanitized request metadata.
- Return protocol-compatible responses.
- Be disabled or removed after validation.

Production deployment must not expose diagnostic
functionality by default.

## 8. Configuration

### 8.1 Environment Variables

| Variable | Required | Description |
|---|---|---|
| DDNS_HOSTNAME | Yes | Authorized DNS hostname |
| CF_ZONE_ID | Yes | Cloudflare zone identifier |
| CF_RECORD_ID | Yes | Cloudflare DNS record identifier |
| DDNS_USERNAME | Yes | Dedicated router username |
| IP_SOURCE | No | connecting-ip or query |
| REQUIRE_HTTPS | No | Defaults to true |
| LOG_LEVEL | No | Defaults to info |
| APP_VERSION | No | Application version |
| MODE | No | Defaults to production |

### 8.2 Secrets

| Secret | Description |
|---|---|
| CF_API_TOKEN | Scoped Cloudflare API token |
| DDNS_PASSWORD | Dedicated router password |

Secrets must be stored using Cloudflare Workers
Secrets and must never be committed to Git.

### 8.3 Example Wrangler Configuration

    {
      "$schema": "node_modules/wrangler/config-schema.json",
      "name": "cloudflare-ddns-gateway",
      "main": "src/index.ts",
      "compatibility_date": "2026-11-29",
      "workers_dev": false,
      "observability": {
        "enabled": true
      },
      "routes": [
        {
          "pattern": "ddns.example.com",
          "custom_domain": true
        }
      ],
      "vars": {
        "DDNS_HOSTNAME": "home.example.com",
        "CF_ZONE_ID": "REPLACE_ME",
        "CF_RECORD_ID": "REPLACE_ME",
        "DDNS_USERNAME": "router",
        "IP_SOURCE": "connecting-ip",
        "REQUIRE_HTTPS": "true",
        "LOG_LEVEL": "info",
        "APP_VERSION": "1.0.0",
        "MODE": "production"
      }
    }

All configuration must be validated before
processing production update requests.

## 9. Security Requirements

### SEC-001 - Least Privilege

The Cloudflare API token must:

- Have Zone DNS Edit permission.
- Be restricted to the target Cloudflare zone.
- Not have account-wide permissions.
- Not use the Global API Key.

The application-level record allowlist must further
restrict updates to the configured record.

Cloudflare zone-level token permissions do not
necessarily restrict access to a single DNS record.

### SEC-002 - Transport Security

- Require HTTPS in production.
- Reject insecure update requests.
- Do not assume port 443 implies HTTPS.
- Do not redirect credential-bearing HTTP requests
  as a substitute for secure transport.
- Validate the router's TLS compatibility.

### SEC-003 - Secret Management

- Use randomly generated dedicated credentials.
- Never hardcode production secrets.
- Never log credentials.
- Never return credentials in responses.
- Document secret rotation procedures.

### SEC-004 - Abuse Protection

- Apply rate limiting to update requests.
- Apply stricter limits to authentication failures.
- Use Cloudflare rate limiting capabilities where
  available under the selected plan.
- Document any plan-dependent limitations.
- Do not introduce paid dependencies without approval.

### SEC-005 - Input Validation

- Restrict supported HTTP methods.
- Restrict accepted hostnames.
- Validate IP addresses.
- Limit query parameter lengths.
- Reject ambiguous or duplicated critical parameters.
- Reject malformed authentication headers.
- Never construct arbitrary upstream API URLs from
  untrusted request parameters.

### SEC-006 - Logging Privacy

Do not log:

- Authorization headers.
- Passwords.
- API tokens.
- Complete unfiltered request URLs.
- Unnecessary personal information.

IP address logging must be minimized and enabled
only where operationally necessary.

## 10. Observability

Implement structured JSON logging.

Example:

    {
      "timestamp": "2026-11-29T12:00:00Z",
      "event": "ddns.update",
      "requestId": "generated-request-id",
      "result": "updated",
      "durationMs": 142
    }

### Event Types

- ddns.request
- ddns.auth.failed
- ddns.validation.failed
- ddns.ip.mismatch
- ddns.update
- ddns.unchanged
- ddns.provider.error
- ddns.rate_limited
- ddns.diagnostic

### Metrics

Where supported by Cloudflare Observability:

- Total update requests.
- Successful updates.
- Unchanged responses.
- Authentication failures.
- Validation failures.
- DNS API failures.
- Request duration.

Use Cloudflare-native observability rather than
introducing an external monitoring platform.

## 11. Error Handling

### 11.1 Cloudflare API Failures

Handle:

- Invalid or expired API tokens.
- Missing DNS records.
- Permission errors.
- API rate limits.
- Network failures.
- Unexpected API responses.
- API timeouts.

Return an appropriate temporary or permanent
DynDNS failure response.

### 11.2 Retry Strategy

For the MVP, rely primarily on the router's
native retry mechanism.

Do not implement unbounded Worker-side retries.

Use bounded request timeouts.

Any internal retry must be safe, limited, and
must not cause duplicate or uncontrolled writes.

## 12. Non-Functional Requirements

### NFR-001 - Cost

Target infrastructure cost:

    EUR 0 per month

Excluding existing domain registration costs.

The solution must operate within applicable
Cloudflare free-tier limits.

Paid services must not be introduced without
explicit approval.

### NFR-002 - Performance

Target normal request latency:

- Less than 1 second for typical successful requests.
- Bounded execution time for upstream API failures.

These are engineering targets, not guaranteed SLAs.

### NFR-003 - Availability

The gateway must not depend on:

- Local computers.
- Raspberry Pi devices.
- NAS devices.
- Docker containers.
- Virtual machines.
- Third-party DDNS providers.

### NFR-004 - Maintainability

- Strict TypeScript configuration.
- Clear separation of responsibilities.
- Minimal dependencies.
- Automated tests.
- Documented deployment.
- Documented troubleshooting.
- Reproducible local development.

### NFR-005 - Portability

The DDNS protocol handling must be independent
of Huawei-specific behavior wherever possible.

Additional router support should not require
changes to the Cloudflare DNS service layer.

## 13. Project Structure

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
    │   └── troubleshooting.md
    ├── wrangler.jsonc
    ├── package.json
    ├── tsconfig.json
    ├── vitest.config.ts
    ├── .gitignore
    ├── .dev.vars.example
    ├── AGENTS.md
    └── README.md

## 14. Testing Strategy

### 14.1 Unit Tests

Cover:

- Basic Authentication parsing.
- Credential validation.
- Hostname normalization.
- Hostname allowlist enforcement.
- IPv4 validation.
- Public IP classification.
- IP source selection.
- DynDNS response formatting.
- Configuration validation.
- Cloudflare API response parsing.
- Error mapping.

### 14.2 Integration Tests

Validate:

- Worker request routing.
- Authentication enforcement.
- HTTPS enforcement.
- DNS record lookup.
- DNS record updates.
- Unchanged IP behavior.
- API error handling.
- Sanitized logging.
- Unauthorized record protection.

### 14.3 Live End-to-End Tests

Use:

- A real deployed Cloudflare Worker.
- A real Cloudflare-managed test DNS record.
- A real scoped Cloudflare API token.
- The physical Huawei HS8247W router.

Required scenarios:

| Scenario | Expected Result |
|---|---|
| Valid update | DNS record updated |
| Repeated update | nochg response |
| Invalid credentials | badauth response |
| Unauthorized hostname | nohost response |
| Invalid IP | Request rejected |
| Private IP | Request rejected |
| HTTP production request | Request rejected |
| API token revoked | Controlled failure |
| DNS record missing | Controlled failure |
| Router reconnect | Update behavior documented |
| Router WAN IP changes | DNS eventually updated |
| Periodic update | Router reports success |

Mocks and test doubles may be used in isolated
unit tests.

They must not be used as evidence that the
production integration or physical router works.

## 15. Deployment Procedure

### Step 1 - Prerequisites

- Cloudflare account.
- Domain managed by Cloudflare DNS.
- Node.js and npm.
- Wrangler CLI.
- Access to Huawei router configuration.

### Step 2 - Create Test DNS Record

Create an A record:

    test.example.com

Configure:

- Proxy status: DNS only.
- TTL: Auto.

Use a separate test record before updating
the production home hostname.

### Step 3 - Create Cloudflare API Token

Configure:

    Permission: Zone / DNS / Edit
    Zone Resources: Specific target zone

### Step 4 - Authenticate Wrangler

    npx wrangler login

### Step 5 - Deploy Diagnostic Worker

Deploy a separate diagnostic Worker without
production DNS credentials.

Configure the router to use disposable
authentication credentials.

Execute the compatibility test matrix.

### Step 6 - Record Compatibility Results

Document:

- Supported transport.
- Actual request path.
- Actual query parameters.
- Authentication scheme.
- Router response handling.
- Retry behavior.
- Update triggers.

Do not proceed until the compatibility
decision gate has been satisfied.

### Step 7 - Configure Production Secrets

    npx wrangler secret put CF_API_TOKEN
    npx wrangler secret put DDNS_PASSWORD

### Step 8 - Deploy Production Worker

    npm ci
    npm run typecheck
    npm test
    npx wrangler deploy

### Step 9 - Validate Production Endpoint

Use curl with dedicated credentials.

    curl --user router \
      "https://ddns.example.com/nic/update?hostname=home.example.com"

Curl should prompt for the password.

Expected response:

    good ACTUAL_PUBLIC_IP

Or:

    nochg ACTUAL_PUBLIC_IP

Execute this test from the home network so
the connecting IP represents the intended
home internet connection.

### Step 10 - Configure Router

Only use the following configuration if
HTTPS compatibility has been established.

| Router field | Value |
|---|---|
| Ativar DDNS | Enabled |
| Nome da WAN | Internet |
| Fornecedor de serviços | dyndns-custom |
| Nome de domínio | home.example.com |
| Nome de utilizador | router |
| Palavra-passe | Dedicated DDNS password |
| Nome de anfitrião | ddns.example.com |
| Porta de serviço | 443 |
| Intervalo de atualização | 7200 |
| Número de tentativas | 0 |
| Modo de encriptação | BASE64 |

### Step 11 - Verify DNS Resolution

    dig home.example.com A @1.1.1.1

Confirm that:

- The resolved IP matches the home public IP.
- The router reports a successful update.
- Worker logs show a successful operation.
- Repeated updates do not cause unnecessary writes.

### Step 12 - Remove Legacy Dependency

Only after successful end-to-end validation:

- Disable the existing No-IP configuration.
- Verify continued automatic DNS updates.
- Remove the diagnostic Worker.
- Revoke disposable credentials.

## 16. Rollback Strategy

If the production gateway fails:

1. Re-enable the existing No-IP configuration.
2. Restore the previous DNS configuration.
3. Disable the production Worker route if necessary.
4. Investigate sanitized Worker logs.
5. Correct the issue in the test environment.
6. Repeat end-to-end validation.

The existing working DDNS configuration must
not be removed before the replacement has
been validated.

## 17. Acceptance Criteria

- [ ] Huawei HS8247W request format documented.
- [ ] HTTPS compatibility established.
- [ ] Router successfully authenticates.
- [ ] Router reports successful DDNS updates.
- [ ] Cloudflare A record updates correctly.
- [ ] DNS resolves to the current public IPv4.
- [ ] Repeated updates are idempotent.
- [ ] Unauthorized hostnames cannot be modified.
- [ ] Invalid credentials are rejected.
- [ ] Private and invalid IP addresses are rejected.
- [ ] Cloudflare API token is scoped to the zone.
- [ ] Production secrets are securely stored.
- [ ] Credentials are not exposed in logs.
- [ ] HTTP production requests are rejected.
- [ ] Real WAN IP change behavior is validated.
- [ ] Automatic periodic updates are validated.
- [ ] No additional hardware is required.
- [ ] No paid infrastructure is required.
- [ ] Automated tests pass.
- [ ] Deployment instructions are complete.
- [ ] Rollback procedure is documented.
- [ ] Existing No-IP dependency can be removed.

If HTTPS is unsupported, the secure router-based
production acceptance criteria cannot be satisfied.

The project must report that limitation rather
than claiming successful completion.

## 18. Implementation Milestones

### M1 - Compatibility Probe

Deliverables:

- Diagnostic Worker.
- Router configuration instructions.
- Sanitized diagnostic logs.
- Compatibility report.
- HTTPS feasibility decision.

### M2 - Core Gateway

Deliverables:

- DynDNS endpoint.
- Authentication.
- Hostname validation.
- Public IP detection.
- Cloudflare DNS integration.
- Protocol-compatible responses.

### M3 - Security and Reliability

Deliverables:

- HTTPS enforcement.
- Secret management.
- Rate limiting strategy.
- Error handling.
- Structured logging.
- Automated tests.

### M4 - Deployment and Validation

Deliverables:

- Production Worker deployment.
- Physical router integration.
- Live end-to-end test evidence.
- DNS verification.
- Operational documentation.

### M5 - Migration

Deliverables:

- Validated replacement of No-IP.
- Removal of diagnostic infrastructure.
- Rollback documentation.
- Final implementation report.

## 19. Future Enhancements

- Multiple authorized hostnames.
- Multiple routers with individual credentials.
- IPv6 and AAAA record support.
- Dual-stack updates.
- Credential rotation.
- Per-client rate limits.
- Cloudflare KV for client configuration.
- Cloudflare D1 for audit history.
- Administration dashboard.
- Notifications when public IP changes.
- Notifications when DDNS updates stop.
- Terraform-based deployment.
- Additional DDNS protocol compatibility.

These enhancements are explicitly outside
the initial MVP.

## 20. Coding Agent Instructions

The implementing agent must:

1. Read this specification before implementation.
2. Review current official Cloudflare documentation.
3. Validate assumptions against the actual platform.
4. Implement Phase 1 before production integration.
5. Stop at the compatibility decision gate.
6. Request real credentials and router interaction
   only when required.
7. Never invent test results.
8. Never substitute mocked integrations for live
   end-to-end validation.
9. Never silently weaken security requirements.
10. Never introduce paid services without approval.
11. Never overwrite the existing working DDNS
    configuration without approval.
12. Maintain a record of implementation decisions.
13. Document unresolved assumptions and blockers.
14. Execute tests before claiming completion.
15. Provide concrete evidence for every completed
    acceptance criterion.
16. Keep the implementation simple and maintainable.

The agent must distinguish between:

- Implemented.
- Unit tested.
- Integration tested.
- Deployed.
- Validated against real infrastructure.
- Validated against the physical router.

These statuses are not interchangeable.

## 21. Definition of Done

The project is complete when the Huawei HS8247W
can securely and automatically update a Cloudflare
DNS record through the deployed gateway, without
No-IP, additional hardware, or recurring
infrastructure costs.

Completion requires evidence from the real
physical router and Cloudflare infrastructure.

If the router does not support HTTPS, the project
must report the secure direct integration as
blocked and document the alternative approaches.

## 22. References

- Cloudflare Dynamic DNS:
  https://developers.cloudflare.com/dns/manage-dns-records/how-to/managing-dynamic-ip-addresses/

- Cloudflare DNS API:
  https://developers.cloudflare.com/api/resources/dns/

- Cloudflare Workers:
  https://developers.cloudflare.com/workers/

- Cloudflare Workers Secrets:
  https://developers.cloudflare.com/workers/configuration/secrets/

- Cloudflare Workers Custom Domains:
  https://developers.cloudflare.com/workers/configuration/routing/custom-domains/

- Cloudflare Workers Pricing:
  https://developers.cloudflare.com/workers/platform/pricing/

- Cloudflare API Tokens:
  https://developers.cloudflare.com/fundamentals/api/get-started/create-token/

- Cloudflare HTTP Headers:
  https://developers.cloudflare.com/fundamentals/reference/http-headers/
