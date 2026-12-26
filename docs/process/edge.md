# The edge: the reverse proxy, the visitor's address, headers and PgBouncer

Status: current · Decisions: [ADR-0010](../adr/0010-web-apps-stack.md), [ADR-0022](../adr/0022-deployment-portable-hosting.md), [ADR-0030](../adr/0030-pgbouncer-transaction-mode-tenant-context.md), [ADR-0058](../adr/0058-issued-documents-printed-and-kept-from-one-template.md) · Slice: [0.5-01](../slices/0.5-01-edge-headers-and-pooler-check.md)

What stands between the internet and the services of a deployed Shifa. It names no host: hosting is open (OD-01), and every address is a setting.

## Who reaches what
`infra/edge/` is one Caddy container, the only one with open ports.

| Asked at | Goes to |
|---|---|
| Clinic web, admin web: `/api`, `/api/*` (exact, lower case) | The API, with the prefix removed once. |
| Clinic web, admin web, the patient app's address: `/connection/websocket` | Centrifugo, this path only. |
| Clinic web, admin web: anything else | The app's built files; an address of the app gets `index.html`, a missing file under `/assets/` 404. |
| The public site and every name under it | booking-web, which lets through what [public site](public-site.md) lists. |
| The patient app's address | The API, without a prefix. |
| `/health*`, `/webhooks*`, `/_test*` of the API, however written | 404, from every address. |
| An address of the API with a dot segment, or an encoded dot or slash | 404: the edge and the API would read it as two different paths. |

The files under `/assets/` are kept by browsers for a year (their names change with their content), everything else is asked for again.

## The visitor's address
Limits and records count by address: failed sign-ins (30 in 15 minutes, then that address waits), the public pages, bookings, proofs of a phone, the screens' codes.

| Way in | Who writes `X-Forwarded-For` | The API sees |
|---|---|---|
| Browser or patient app → edge → API | The edge, anew, with the address it sees. What the visitor sent is dropped. | The edge as its neighbour: the last entry is the visitor. |
| Browser → edge → booking-web → API | The edge. booking-web hands it on unchanged and adds nothing. | booking-web as its neighbour: the last entry is still the visitor. |

So there is **one** hop to believe on both. `API_TRUSTED_PROXIES` names the neighbours, by address or range; the API takes the last entry from them and ignores the header from anyone else. It is a list and not a number of hops because Fastify 5 trusts nobody for a number, silently: every visitor would again be one address. A deployed API does not start without it, and refuses a range wider than /8 (IPv6: /32).

What the deployment must keep true:
1. **Only the edge has published ports.** The API and booking-web answer on an internal network. Whoever reaches booking-web past the edge could write their own address.
2. **The edge sees real addresses.** Docker hides them in some set-ups: a published port on a network without IPv6 gives every IPv6 visitor the gateway's address. After the first deploy, sign in wrongly from two networks, over IPv4 and IPv6, and look at the addresses' effect: 30 failures from one must not stop the other.
3. **The range holds the two services and nobody else.** Give them a network of their own.

### A service in front
A CDN or a load balancer before the edge would make itself every visitor. It then needs Caddy's `trusted_proxies` with that service's ranges in `infra/edge/Caddyfile`, a test of it, and a decision: such a service reads patients' data.

## Logs
There is no access log. Caddy writes a line with the whole request when a service does not answer; its address can hold a token (a patient's turn page, a file, an export), so the log drops the request and keeps the error. The API logs the route's pattern, never the address ([observability](observability.md)).

## Security headers
`packages/web-shell/src/vite/security-headers.ts` is the policy of clinic web and admin web, with a reason at each line. `vite preview` sends it, so every journey runs under it, and a test compares the Caddyfile with it. To change it: that file, the Caddyfile, then the journeys.
- Scripts: the app's own files, and the script that lays out an issued document, by its hash. When that script changes, its test gives the new hash and the header's test names the Caddyfile.
- A document is drawn and printed in a frame that takes the app's policy over; a patient's PDF opens from `blob:`.
- The dev server sends none: its reloading needs inline scripts.
- booking-web sets its own (`src/proxy.ts`). The API's answers get `default-src 'none'` unless the route says better.
- **Not sent: `Strict-Transport-Security`.** Browsers remember it for months, for every name under the domain when it says so. It is turned on with the real domain, short at first.

## PgBouncer
A deployed API needs `PGBOUNCER_STATS_URL`: PgBouncer's console, as a login that is only in `stats_users`. Before its first transaction it checks what ADR-0030 requires and stops, naming the setting, when one is wrong:
- `pool_mode = transaction`, `server_reset_query = DISCARD ALL`, `server_reset_query_always = 1`, `max_prepared_statements` above 0;
- no database or user with a `pool_mode` of its own, no entry that forces a user;
- `idle_in_transaction_session_timeout` set on the database (`ALTER DATABASE … SET`);
- the four `DATABASE_URL*` go through that same PgBouncer.

**After any change of PgBouncer's configuration, restart the API,** which asks again. Two things a reload does not do (measured on 1.26.1): it does not forget a forced user when the entry is corrected, only a restart does; and server connections keep the limits they began with until they close.

Every transaction also says which role runs it and on which server connection. Another role is refused before any work, and the full check (no superuser, no `BYPASSRLS`, no owned table, no membership) runs once for each server connection, so a reload that leads somewhere else is caught at the next transaction.

## Settings
| Name | Where | Value |
|---|---|---|
| `DEPLOYMENT_ENVIRONMENT` | API, booking-web | `staging` or `production`. **Everything this page calls required hangs on it:** without it the API takes itself for a development machine, and says at its start "not set up as a deployment". Any name but `development`, `local`, `test` and `ci` counts as a deployment. |
| `API_TRUSTED_PROXIES` | API | Addresses or ranges of the edge and booking-web, separated by commas. |
| `PGBOUNCER_STATS_URL` | API | `postgres://<stats login>:<password>@<pgbouncer>:<port>/pgbouncer`. |
| `EDGE_CLINIC_SITE`, `EDGE_ADMIN_SITE`, `EDGE_APP_SITE` | Edge | The address of clinic web, of admin web, and the one the patient app calls. |
| `EDGE_BOOKING_SITES` | Edge | The public site and the names under it: `<site>, *.<site>`. The wildcard certificate needs the DNS provider's part of Caddy or certificate files. |
| `EDGE_API`, `EDGE_BOOKING_WEB`, `EDGE_REALTIME` | Edge | `host:port` of each service. |
| `EDGE_CLINIC_DIST`, `EDGE_ADMIN_DIST` | Edge | The folders of the built apps. |

## Tests
| What | Where |
|---|---|
| The edge itself, in its container | `scripts/test/edge.test.mjs` |
| Whose header the API believes; sign-in behind a proxy | `apps/api/test/trusted-proxies.test.ts`, `test/identity/sign-in-behind-proxy.test.ts` |
| booking-web hands the address on as it came | `apps/booking-web/test/site.test.ts` |
| The policy | `packages/web-shell/test/security-headers.test.ts`, and every journey |
| PgBouncer's settings and reloads | `packages/db/test/pooling/pooler-settings.test.ts` |
| A production start, accepted and refused | `apps/api/scripts/boot-check.ts` |
