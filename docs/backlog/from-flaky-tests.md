# Backlog: left by the flaky-tests fix

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **low** · Chromium drops new connections with `net::ERR_NETWORK_CHANGED` when a container starts beside it, and `verify node packages` runs the browser tests of booking-web beside packages that start containers. Reads are asked again now; a POST or a page load can still fail. Run booking-web's browser tests apart from those packages. · When a failed booking-web test prints ERR_NETWORK_CHANGED under «Requests that broke» · flaky-tests
- **low** · Tests that judge the product by the machine's clock can fail on a loaded runner: api `reports/year-speed` (2 s; 6.2 s in job 160017313165), `files/inspect` (1 s), `billing/print-branding` (4 s), `patients/search-bench`, `clinical/chart-speed`, `identity/sign-in` timing ratio, `offline` busy day. Compare with a baseline in the same run, as `packages/contracts/test/cost.ts` does. · When one of them next fails without a change to its subject · flaky-tests
- **low** · web-shell and admin-usage test helpers work out «today» once at import or beside the product's own reading (`a04s-support`, `a09-reception-support`, `a11-doctor-support`, `a06-commission`), so a run across midnight may differ by a day. Use `atFixtureTime()`. · When one of these helpers is next edited · flaky-tests
