# Backlog: from B-03-01 (drawings and contract of B-03)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · New advisories of 2026-12-30 turn `dependency audit` red on every pull request: `ws` below 8.23.2 (GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr) and `js-yaml` below 4.3.3 (GHSA-2xrw-5p2q-h55j). Raise both in a pull request of their own. Both reach only tools of development and tests (`pnpm audit --prod` finds nothing high). · now, on the owner's word · B-03-01
- **low** · The budget test of `packages/mouth` (200 ms) measured 206.6 ms once on a busy runner of `verify ui`. · If it fails again · B-03-01
- **low** · No pictures of the screens of B-03: the prototype is the board. Take them with the first machine that has a browser. · With B-03-04 · B-03-01
