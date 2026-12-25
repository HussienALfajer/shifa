# Map of the public page (PMTiles)

Status: current · Spec: [A-11a](../specs/patient-app/A-11a-doctor-verification-and-online-booking.md) criterion 50 · Decisions: [ADR-0010](../adr/0010-web-apps-stack.md), [ADR-0063](../adr/0063-patient-account-outside-clinics-and-published-directory.md) · Slice: [A-11a-02](../slices/A-11a-02-verification-page-and-rules.md)

The doctor's page shows a branch on a map only when the visitor presses for it. The tiles come from our own server, so no map company learns who looked for which doctor. They are read out of one file: an extract of Syria in the PMTiles format, not kept in this repository.

## How it fits together
| Piece | Where | What it does |
|---|---|---|
| The file | `MAP_TILES_PATH` on the API's host | Vector tiles of Syria from OpenStreetMap data (ODbL: the page must show «© OpenStreetMap»). |
| The route | `GET /public/map/tiles/{z}/{x}/{y}` (`apps/api/src/modules/public-page/map-tiles.ts`) | One tile, `application/vnd.mapbox-vector-tile`; 404 outside the file; 1,200 a minute per network. |
| The drawing | `packages/map` (`@shifa/map`) | MapLibre with our own style, used by `apps/booking-web` and by the branch's place on clinic web; loaded on a press. |

Without `MAP_TILES_PATH`, or when the file does not open, tiles answer 503 `service_unavailable` and the page shows the address and landmark in words. A file that failed is tried again after a minute.

## Make or renew the file
Done by hand on a computer with the internet, about twice a year:
1. Install the `pmtiles` command (github.com/protomaps/go-pmtiles).
2. Cut Syria out of a daily build listed at `maps.protomaps.com/builds`:
   `pmtiles extract https://build.protomaps.com/<yyyymmdd>.pmtiles syria.pmtiles --bbox=35.5,32.2,42.5,37.4 --maxzoom=15`
3. Check it with `pmtiles verify syria.pmtiles`, copy it to the host under a new name, point `MAP_TILES_PATH` at it and restart the API. Never write over a file in use.
