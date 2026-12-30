---
name: run-shifa
description: Start the whole Shifa product on this computer with demo data (clinic web, admin web, the booking site, the API, and the Flutter patient app on a local emulator or phone). Use to see or screenshot a change in the real app, or when the owner wants to try it. Not for tests, `pnpm verify`, component stories or a deployed site.
---

Needs Docker and Playwright's Chromium. Owner's page: `docs/process/run-the-app.md`.

1. `pnpm app:up` in the background with a long timeout (2 to 4 minutes; safe to repeat). It prints addresses, accounts and the password. Busy ports: `--shift 100`; never stop another program.
2. `pnpm app:shot <clinic|admin|booking> [<path>] --as <role> [--dark] [--phone] [--out <folder>]`, then Read the picture it names. Roles: admin, owner, doctor, reception, accountant, owner-2, dentist, assistant, dental-owner, dental-reception. No path is the home page; in Git Bash leave out its first slash (`queue/mine`). A line `in the page:` is an error to look into.
3. Web changes reload by themselves. After a change to the API or a migration: `app:down`, then `app:up` (new data).
4. To click through: the preview `shifa-clinic-web` (port 5173), or any browser. Second step: `pnpm app:code <role>`.
5. `pnpm app:down` when done, unless the owner is using it. One stack per computer: "running from" another checkout means all of these refuse; `app:down --other` only when nobody uses it.

Synthetic data only; pictures stay outside any repository.

## Patient app (local computer only: cloud containers have no KVM)
In `apps/patient-app`, without `--shift`:
- Emulator: `node ../../scripts/dart.mjs flutter run`; it finds the stack at `10.0.2.2`.
- Phone by USB: `adb reverse tcp:3000 tcp:3000`, the same for 5175, then add `--dart-define=SHIFA_API_URL=http://127.0.0.1:3000 --dart-define=SHIFA_SITE_URL=http://127.0.0.1:5175`.
- Sign in with the patient's phone `app:up` prints. For the WhatsApp message the app asks for: `pnpm app:whatsapp <phone> <its words>`.
- Picture: `adb exec-out screencap -p > <folder outside the repository>/x.png`.
