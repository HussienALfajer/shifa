# @shifa/admin-web

The super admin web app. This app is only the mount: `src/main.tsx` starts `@shifa/web-shell` with `app: 'admin'`, so a session without `platformAdmin` is signed out (`reason=not_admin`). Its screens are in `packages/web-shell/src/admin/` (read that package's `CLAUDE.md`).

- `pnpm --filter @shifa/admin-web dev` on 5174; `/api` goes to `SHIFA_API_URL` (default `http://127.0.0.1:3000`).
- `test/production-build.test.ts` builds for production and refuses UI SDK's development history.
