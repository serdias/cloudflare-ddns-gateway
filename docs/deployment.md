# Deployment

This document describes the full deployment procedure for the Cloudflare
DDNS Gateway, from prerequisites through migration off the existing No-IP
configuration.

> **Note:** The deployment is split into two phases. Phase 1 (diagnostic)
> establishes the router's actual request format and HTTPS compatibility.
> Phase 2 (production) deploys the secure gateway. Production may proceed
> only after the compatibility decision gate (see
> [compatibility-report.md](./compatibility-report.md)) is satisfied.

## Step 1 — Prerequisites

- A Cloudflare account.
- A domain managed by Cloudflare DNS.
- Node.js and npm installed locally.
- Wrangler CLI available (`npm i -g wrangler` or via `npx`).
- Access to the Huawei HS8247W router configuration.

## Step 2 — Create Test DNS Record

Create an A record in the Cloudflare dashboard:

```
test.example.com
```

Configure:

- **Proxy status:** DNS only (no orange cloud).
- **TTL:** Auto.

Use a separate test record before updating the production home hostname.

## Step 3 — Create Cloudflare API Token

Create a scoped API token in the Cloudflare dashboard:

- **Permission:** `Zone / DNS / Edit`
- **Zone Resources:** Specific target zone only

Do not use the Global API Key. The token must not have account-wide
permissions.

## Step 4 — Authenticate Wrangler

```bash
npx wrangler login
```

## Step 5 — Deploy Diagnostic Worker

Deploy a separate diagnostic Worker without production DNS credentials.

```bash
npx wrangler deploy
```

Configure the router to use disposable authentication credentials (see
[router-configuration.md](./router-configuration.md)).

Execute the compatibility test matrix (T01–T08) and record the results in
[compatibility-report.md](./compatibility-report.md).

Do not proceed to production until the compatibility decision gate has been
satisfied.

## Step 6 — Record Compatibility Results

Document:

- Supported transport (HTTP / HTTPS).
- Actual request path.
- Actual query parameters.
- Authentication scheme.
- Router response handling.
- Retry behavior.
- Update triggers.

## Step 7 — Configure Production Secrets

```bash
npx wrangler secret put CF_API_TOKEN
npx wrangler secret put DDNS_PASSWORD
```

`CF_API_TOKEN` is the scoped Cloudflare API token from Step 3.
`DDNS_PASSWORD` is a dedicated, randomly generated router password.

## Step 8 — Deploy Production Worker

```bash
npm ci
npm run typecheck
npm test
npx wrangler deploy
```

## Step 9 — Validate Production Endpoint

Use `curl` with dedicated credentials:

```bash
curl --user router \
  "https://ddns.example.com/nic/update?hostname=home.example.com"
```

`curl` should prompt for the password.

Expected response:

```
good ACTUAL_PUBLIC_IP
```

Or:

```
nochg ACTUAL_PUBLIC_IP
```

Execute this test from the home network so the connecting IP represents the
intended home internet connection.

## Step 10 — Configure Router

Only use the following configuration if HTTPS compatibility has been
established:

| Router field | Value |
|---|---|
| Ativar DDNS | Enabled |
| Nome da WAN | Internet |
| Fornecedor de serviços | dyndns-custom |
| Nome de domínio | home.allainow.com |
| Nome de utilizador | router |
| Palavra-passe | DDNS_PASSWORD (worker secret) |
| Nome de anfitrião | ddns.allainow.com |
| Porta de serviço | 80 |
| Intervalo de atualização | 7200 |
| Número de tentativas | 0 |
| Modo de encriptação | BASE64 |

## Step 11 — Verify DNS Resolution

```bash
dig home.example.com A @1.1.1.1
```

Confirm that:

- The resolved IP matches the home public IP.
- The router reports a successful update.
- Worker logs show a successful operation.
- Repeated updates do not cause unnecessary writes.

## Step 12 — Remove Legacy Dependency

Only after successful end-to-end validation:

- Disable the existing No-IP configuration.
- Verify continued automatic DNS updates.
- Remove the diagnostic Worker.
- Revoke disposable credentials.

## Rollback Strategy

If the production gateway fails:

1. Re-enable the existing No-IP configuration.
2. Restore the previous DNS configuration.
3. Disable the production Worker route if necessary.
4. Investigate sanitized Worker logs.
5. Correct the issue in the test environment.
6. Repeat end-to-end validation.

The existing working DDNS configuration must not be removed before the
replacement has been validated.

## Local Development

For local development and testing:

1. Install dependencies:

   ```bash
   npm ci
   ```

2. Copy the example secrets and set real values:

   ```bash
   cp .dev.vars.example .dev.vars
   ```

3. Run the tests:

   ```bash
   npm test
   ```

4. Run the type checker:

   ```bash
   npm run typecheck
   ```

5. Run the Worker in local development mode:

   ```bash
   npm run dev
   ```

   The `.dev.vars` file is loaded by Wrangler for local development.

## Cost

The target infrastructure cost is **EUR 0 per month**, excluding existing
domain registration costs. The solution operates within the Cloudflare
free-tier limits. Paid services must not be introduced without explicit
approval.
