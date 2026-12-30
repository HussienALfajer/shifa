# Run the whole app on your computer

Status: current · Code: `scripts/app.mjs`, `e2e/scripts/dev-stack.ts` · Skill: `/run-shifa`

One command starts everything with demo data: the clinic web system, the super admin's web, a clinic's public booking page and the API, on a database of their own that is thrown away at the end. It needs Docker running and, once, `pnpm install` and `pnpm --filter @shifa/e2e exec playwright install chromium`.

| Command | What it does |
|---|---|
| `pnpm app:up` | Starts it (two to three minutes, over a minute more the first time) and prints the addresses, the accounts and their password. Run again, it only prints them again. |
| `pnpm app:code <role>` | The authenticator's code for the second step of signing in: `admin`, `owner`, `doctor`, `reception`, `accountant`, `owner-2`, `dentist`, `assistant`, `dental-owner` or `dental-reception`. A code works once. |
| `pnpm app:shot <app> [<path>] --as <role>` | A picture of one page of `clinic`, `admin` or `booking` (no path: its home page), in `~/.shifa/app/shots` or `--out <folder>`; `--dark`, `--phone`. Never inside a repository. |
| `pnpm app:whatsapp <phone> <words>` | What a patient writes to the platform on WhatsApp, to sign in to the patient app or to «مواعيدي» on the booking site. |
| `pnpm app:down` | Stops it and deletes its data. It touches nothing it did not start, and refuses when the app was started from another checkout (`--other` stops that one too). |

## Where things are
| Address | What |
|---|---|
| `http://localhost:5173` | Clinic web: owner, doctor, reception, accountant |
| `http://127.0.0.1:5174` | Admin web: super admin. Keep `127.0.0.1`: each app has its own sign-in |
| `http://clinic-demo.localhost:5175` | The first clinic's public page and online booking |
| `http://127.0.0.1:3000` | The API |

All of it answers on this computer only. The desktop app's preview opens clinic web as `shifa-clinic-web`.

## The demo
- **«عيادات حلب التجريبية»:** two branches, five doctors, a week of appointments, and today's queue of one doctor with every state (done, with the doctor, waiting, emergency, no-show, cancelled, not arrived). Visits, one signed; invoices in pounds, dollars and lira: paid, part-paid, by installments, and one service not yet invoiced.
- Something waits for each role there (`seed-demo-waiting.ts`): an unsigned visit, a drawer with a difference, an overdue installment, appointments to move, a follow-up nobody booked.
- **«عيادة إعزاز التجريبية»:** one doctor, two patients waiting (`owner-2`).
- **«عيادة الأسنان التجريبية»:** a dentist (`dentist`), an assistant who may record on the teeth (`assistant`), its owner and its reception (`dental-owner`, `dental-reception`), and four patients with an open visit each: one with something of every kind in the mouth, one with nothing, a child of eight and one of four (`seed-teeth.ts`).
- The patient `app:up` prints has no booking of their own yet: «مواعيدي» is empty until you book online with that phone.
- "Today" is the day it was started: start it again tomorrow for a new day.
- Every person is synthetic. The accounts are the same each time and exist nowhere else.

## The patient app
On this computer, with an emulator or a phone by USB: the steps are in `.claude/skills/run-shifa/SKILL.md`.

## When something is wrong
| It says | Do |
|---|---|
| Docker does not answer | Start Docker Desktop, wait until it is running, try again |
| A port is used by another program | Close that program, or `pnpm app:up --shift 100` (all ports + 100; the preview and the patient app expect the usual ones) |
| Running from another folder, not from this checkout | One runs per computer, and it may be in use. Use it from that folder, or `pnpm app:down --other`, then `pnpm app:up` here |
| Some containers could not be removed | Check that Docker is running, then `pnpm app:down` again |
| The start failed | The end of the log is printed; all of it is in `~/.shifa/app/up.log` |

## What it is not
- WhatsApp and the PDF service are stand-ins: no message leaves the computer and a stored PDF is not a real one. There is no voice pack and no map file.
- Changes to the web apps show at once. A change to the API or the database needs `app:down` and `app:up`.
- Its database, services and servers take about 2 GB of memory while it runs.

## How it works
`e2e/scripts/stack.ts` starts the services for both this and the end-to-end journeys; the demo comes from `seed-demo.ts` through the real API. The process that holds it runs apart from the terminal and answers `pnpm app:*` over a local pipe. The authenticators' keys and the sessions stay in its memory; `~/.shifa/app/run.json` holds only the ids of its containers and networks. `app:down` removes by them whatever did not stop by itself, also after a crash, and deletes the file last.
