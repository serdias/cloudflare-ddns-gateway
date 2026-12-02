# Router Configuration

This document describes how to configure the Huawei HS8247W router to use
the Cloudflare DDNS Gateway. The router uses the `dyndns-custom` DDNS
provider, which allows a custom server hostname, port, and authentication
encoding.

> **Important:** The existing No-IP configuration is operational and must
> remain available until the new solution has been successfully validated.
> Do not overwrite the working No-IP configuration unless necessary and
> explicitly approved.

## Router Properties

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

## Diagnostic Router Configuration (Phase 1)

Use the following configuration to establish the router's actual request
format and HTTPS compatibility:

| Setting | Value |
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
| Número de tentativas | Limited during testing |
| Modo de encriptação | BASE64 |

Use a separate DDNS configuration entry if the router permits it.

## Production Router Configuration (Phase 2)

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

## Compatibility Notes

- **Do not assume that changing the router's port to 443 enables HTTPS.**
  The router may attempt plain HTTP on a TLS-only port, which would
  produce an unsuccessful request. This must be validated empirically.
- **Base64 encoding must never be treated as encryption.** It is only an
  encoding of the `username:password` string.
- The router's minimum update interval is 7200 seconds (2 hours), which
  matches the production configuration.
- Unlimited retries (value 0) are supported by the router.

## Expected Router Behavior

The router sends a DynDNS update request of the form:

```
GET /nic/update?hostname=home.allainow.com&myip=203.0.113.10
```

or, with the legacy `system` parameter:

```
GET /nic/update?system=custom&hostname=home.allainow.com&myip=203.0.113.10
```

The gateway must tolerate recognized legacy parameters that do not alter
the requested behavior.

The expected responses from the gateway are:

| Response | Meaning |
|---|---|
| `good <ip>` | DNS record updated |
| `nochg <ip>` | IP address unchanged |
| `badauth` | Authentication failed |
| `nohost` | Hostname not authorized or missing |
| `notfqdn` | Invalid hostname |
| `badagent` | Unsupported client or request |
| `dnserr` | DNS provider failure |
| `911` | Temporary service failure |

The exact HTTP status codes and response formatting must be validated
against the physical router (see [compatibility-report.md](./compatibility-report.md)).
