# WhatsApp gateway (WAHA GOWS)

Status: current · Spec: [A-09](../specs/messaging/A-09-messaging-and-verification.md) criteria 13 to 19, 24 to 34, 57, 58 · Decisions: [ADR-0036](../adr/0036-whatsapp-gateway-pacing-and-reverse-verification.md), [ADR-0060](../adr/0060-whatsapp-opt-out-stays-and-hidden-numbers.md) · Slices: [A-09-02](../slices/A-09-02-whatsapp-gateway-and-verification.md), [A-09-03](../slices/A-09-03-message-engine.md)

Two WAHA containers: one holds the platform's number, which verifies phones; the other holds each clinic's own number. Each has its own PostgreSQL for its linked sessions. The API calls them with a key of their own, and they call the API's webhook with signed events. It is an unofficial gateway: WhatsApp can restrict or ban a number.

## Run it locally
| Command | What it does |
|---|---|
| `pnpm whatsapp:up` | First run: writes `infra/whatsapp/.env` (git-ignored, mode `0600`) with random secrets, never printed. Starts the containers on `127.0.0.1:3321` (platform) and `3322` (clinics) and names the keys to add to `apps/api/.env`. |
| `pnpm whatsapp:down` | Stops them. The databases stay, with the linked sessions; keep `.env` with them. |

- The seven `WHATSAPP_*` keys or none. Without them the API runs, nothing can be linked and verification answers 503.
- On Linux the containers reach the API only if it listens beyond the loopback: `API_HOST=0.0.0.0`, on a trusted network.
- **`WHATSAPP_ALLOWLIST`:** outside production only the phones listed ever receive a message; empty means nobody. In production (`DEPLOYMENT_ENVIRONMENT=production`) leave it unset: everyone who opted in.
- Linking a number links a real account. Use one kept for tests alone; automated tests never start a session, they use a stand-in.

## The numbers
- **Dedicated:** a linked number shows the gateway everything it receives. Use a number that is in no group and serves nothing else. The API drops group, channel and status messages without keeping them.
- **The clinic's number** is linked by its owner; the platform's by a super admin on the platform's messaging page. Link the platform's number first: without it no phone can be verified.
- A WhatsApp warning or refusal (463, 475) pauses the clinic's sending for 24 hours, then until its owner resumes. Linking again does not end a pause.

## What leaves, and when
- The API's own worker looks every 5 seconds ([ADR-0064](../adr/0064-message-table-as-the-queue.md)); without the `WHATSAPP_*` keys it still runs, and what is due becomes a task for reception.
- One message at a time per clinic, 20 to 60 seconds between two, at most 30 an hour and 6 to one phone, none from 21:00 to 08:00 on the branch's clock. With the gateway away for 30 minutes, what waits becomes tasks.
- **Phone notifications** go before WhatsApp once the patient app exists (A-11): the three `FCM_*` keys of a Firebase service account in `apps/api/.env`, all or none. Without them no notification is sent.

## When something is wrong
1. **Health** is checked every 5 minutes per session. The clinic's page and the platform's attention list say `gateway_down`, `unlinked_by_phone` or `paused`.
2. **`webhook refused`** in the API's log names the container and the check: `signature` (the two `.env` files differ), `time` (clocks more than 10 minutes apart; after the API was away, also events too old to matter), `session` (a session that is not this container's). A 404 without a line is a wrong `WHATSAPP_WEBHOOK_HOST`.
3. **A container restarted:** its sessions start again from its database. A lost database means every number is linked again; opt-ins are in Shifa's database and stay.
4. **`member links limited`** names a clinic that made 30 member adds, links or phone edits in an hour; it is refused until the hour passes. Look at why: these can be used to learn which phones have an account.
5. **The API was away:** the clinics' gateway sends each event again for about nine hours, at growing gaps, and the API still hears a word it knows («إيقاف», `اشتراك`, «إلغاء», «تأكيد») up to 12 hours old. So a word may be heard as long after the API is back as it was away; an «إيقاف» heard that late stops the messages without a confirmation. What was written during a longer outage, or before the gateway itself restarted, is lost.

## Production notes
- **Network:** no published port and no `extra_hosts` (both are for development). A container needs the internet for WhatsApp, so the host's firewall limits what it reaches: WhatsApp and the API, nothing else of the host or its network. The API joins `api-platform` and `api-clinics`; each container reaches only its own database. The public proxy must not forward `/webhooks/`.
- **Secrets:** the four keys, and both databases (they hold the WhatsApp sessions: whoever has one can act as the number), in the host's secret store and encrypted backups.
- **Logs:** the containers log errors only and their logs stay on the host; they can name a sender.
- **Room:** about 0.3 GB per container with no session, limited to 2 GB, and 0.1 GB per database.
- **Before the pilot:** written confirmation of the GOWS licence (ADR-0036).

## Changing the image
Change the tag and digest in `infra/whatsapp/compose.yml` (at least 24 hours old), run `pnpm whatsapp:up`, link the test number and replay the S5 checks: QR, a keyword from a phone, a tick, unlink. When a payload's shape changed, capture and scrub a new fixture first.
