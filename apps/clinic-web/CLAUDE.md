# @shifa/clinic-web

The clinic web system. This app is only the mount: `src/main.tsx` starts `@shifa/web-shell` with `app: 'clinic'`. Routes, session and every screen are in `packages/web-shell` (read its `CLAUDE.md`).

- `pnpm --filter @shifa/clinic-web dev` on 5173 (setup links point here, `CLINIC_WEB_URL`); `/api` goes to `SHIFA_API_URL` (default `http://127.0.0.1:3000`).
- `test/production-build.test.ts` builds for production and refuses UI SDK's development history.
