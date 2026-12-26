# Realtime (Centrifugo)

Status: current · Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 19, 20 · Requirement: SCH-29 · Decisions: [ADR-0015](../adr/README.md), ADR-0043 · Slice: [A-05-05](../slices/A-05-05-realtime-centrifugo.md)

Reception and doctors see each queue change within 2 s. The API writes a minimal signal in the same transaction as the change (`realtime_outbox`). After the commit, a relay inside every API process publishes it to Centrifugo on the branch's channel `queue:<tenant>:<branch>`. Clients then refetch what they may read. A signal holds kinds, ids and integers only (`RealtimeSignal` in `@shifa/contracts`, strict), never a name, phone, file number or appointment id.

## How it fits together
| Piece | Where | What it does |
|---|---|---|
| Writer | `apps/api/src/modules/realtime/signal.ts` | `signal(tx, tenant, branch, payload)`: parses the strict schema, inserts one outbox row in the caller's transaction. `bumpOccurrence()` (queue) calls it on every queue write; A-04's writes of today reach it through the `TODAY_CHANGES_PORT`. |
| Relay | `relay.service.ts` | Runs every 500 ms, and at once after a request that wrote a signal. It leases due rows across clinics through the SECURITY DEFINER functions `realtime_outbox_*` (owned by the NOLOGIN role `shifa_realtime`; `SKIP LOCKED`, so API processes share the work). It publishes each channel's rows in order over Centrifugo's HTTP API (2 s timeout), deletes the published rows and retries failed ones after 1 s, doubling to 30 s. Rows older than 10 min are dropped and counted. |
| Token | `GET /realtime/token` (`queue.view`) | An HS256 connection JWT for 5 min. `sub` is the member; the `channels` claim names the session's current branch only. Centrifugo subscribes the client itself (server-side subscriptions), so a client cannot ask for another channel. A branch switch fetches a new token. |
| A patient's token | `GET /patient/realtime-token` (A-11b-04) | The same for a patient's session: `channels` names one `turn` channel per appointment of theirs that is live now. A signal says that something changed, with no figure and no person. |
| Web client | `packages/web-shell/src/realtime/` | `RealtimeProvider` (connects, refreshes the token, reconnects, exposes `live`), `useQueueSignals`, `useRefetchOnSignal`. A newer `version` invalidates the query. A failed recovery refetches every queue query. After 5 s offline the client polls every 15 s. |
| Screens (A-05-06) | `screen-channels.ts`, `GET /screen/realtime-token` (device token) | Each paired waiting-room screen has its own channel `screen:<tenant>:<screen>`. Every queue change of the branch writes `{ kind: "screen", version }` there, every call `{ kind: "call", callId }`, «اختبار» `{ kind: "test" }`. The TV's token lasts 5 min; `sub` is `screen:<id>`, and the `channels` claim names its own channel only. Revoking a screen ends its connections at once through Centrifugo's `disconnect` API (code 3501, no reconnect). |
| Centrifugo | `infra/realtime/` | OSS v6 with Valkey, both pinned by digest. Namespace `queue`: history 100 signals for 10 min, forced recovery, no presence. Namespace `screen`: history 20 for 2 min. Namespace `turn`: a patient's live turn, history 5 for 2 min. Clients can't subscribe, publish or read history in either. WebSocket only. |

Without the `REALTIME_*` keys the API still starts. The relay then drops each signal at once (the outbox does not grow), the token route answers 503 `realtime_unavailable`, and clients poll.

## Run it locally
| Command | What it does |
|---|---|
| `pnpm realtime:up` | First run: writes `infra/realtime/.env` (git-ignored, mode `0600`) with a random HTTP API key and token secret, never printed. Starts Centrifugo (`127.0.0.1:8010`; GlitchTip holds 8000) and Valkey, waits for health, and prints the four keys to add to `apps/api/.env`. |
| `pnpm realtime:down` | Stops the stack. |

Add to `apps/api/.env` the keys `realtime:up` prints:
`REALTIME_API_URL=http://127.0.0.1:8010`, `REALTIME_API_KEY`, `REALTIME_TOKEN_SECRET` (the two values from `infra/realtime/.env`) and `REALTIME_WS_PATH=/connection/websocket`. The clinic and admin Vite servers proxy `/connection/websocket` to `SHIFA_REALTIME_URL` (default `http://127.0.0.1:8010`), so the browser stays same-origin.

Tests start their own Centrifugo with Testcontainers: the same image and `config.json`, the memory engine and fresh secrets. CI needs no service.

## Production notes
- `REALTIME_API_KEY` and `REALTIME_TOKEN_SECRET` are secrets: at least 32 bytes each, different from each other and from `BETTER_AUTH_SECRET` and `AUTH_HMAC_KEY` (the API refuses to start otherwise). They live in the host's secret store, never in the repository. Centrifugo reads them from `CENTRIFUGO_HTTP_API_KEY` and `CENTRIFUGO_CLIENT_TOKEN_HMAC_SECRET_KEY`.
- The WebSocket goes through the same reverse proxy as the web app ([edge](edge.md)), at `/connection/websocket` on the app's origin. Centrifugo's HTTP API and metrics stay on the internal network: the proxy forwards only that path, and Centrifugo serves its API, `/metrics` and `/health` on its internal port. Valkey requires authentication and sits on an isolated network. `CENTRIFUGO_CLIENT_ALLOWED_ORIGINS` lists the web apps' origins.
- `sql/roles.sql` creates `shifa_realtime` (NOLOGIN) and lets `shifa_owner` hand the relay's functions to it. Run it before the A-05-05 migration.
- Metrics (OpenTelemetry, no tenant or channel labels): `realtime.relay.published`, `realtime.relay.publish_failures`, `realtime.relay.dropped`, `realtime.outbox.pending`, `realtime.outbox.oldest_age`. Centrifugo exposes Prometheus metrics on `/metrics`. Scraping them into the local stack is a backlog item.

## Updating Centrifugo or Valkey
Change the tag and digest together in `infra/realtime/compose.yml`, and `REALTIME_IMAGE` in `apps/api/test/realtime/centrifugo.ts` (`realtime-infra.test.ts` compares them). Use an image at least 24 hours old.
